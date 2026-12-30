import json
import logging
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.db import transaction
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .models import User
from .passwords import replace_password

pool = ThreadPoolExecutor(max_workers=2)
logger = logging.getLogger(__name__)


def provider_error_code(error):
    # Provider messages may contain addresses or other private data.
    try:
        body = json.loads(error.read(4096))
    except (OSError, ValueError):
        return "unknown"
    code = body.get("code") if isinstance(body, dict) else None
    if code in ("unauthorized", "permission_denied", "access_denied", "invalid_parameter",
                "missing_parameter", "not_enough_credits", "account_under_validation",
                "account_suspended", "too_many_requests", "invalid_key", "forbidden"):
        return code
    return "unknown"


def mail_ready():
    configured = (settings.BREVO_FROM_EMAIL if settings.BREVO_API_KEY
                  else settings.RESET_API_KEY and settings.RESET_FROM)
    return bool(configured and settings.RESET_ORIGIN.startswith("https://"))


def deliver(email, link, *, verification=False):
    provider = "brevo" if settings.BREVO_API_KEY else "resend"
    payload = {
        "from": settings.RESET_FROM, "to": [email],
        "subject": "Reset your TaskFlow Pro password",
        "text": f"Choose a new password within 30 minutes.\n\n{link}\n\nIf you didn't request this, ignore this message.",
    }
    if verification:
        payload["subject"] = "Verify your TaskFlow Pro email"
        payload["text"] = (
            f"Confirm your email within 30 minutes.\n\n{link}\n\n"
            "If you didn't create this account, ignore this message."
        )
    kind = "verification" if verification else "password reset"
    headers = {"Content-Type": "application/json", "User-Agent": "TaskFlowPro/1"}
    if settings.BREVO_API_KEY:
        endpoint = "https://api.brevo.com/v3/smtp/email"
        headers["api-key"] = settings.BREVO_API_KEY
        payload = {
            "sender": {"name": "TaskFlow Pro", "email": settings.BREVO_FROM_EMAIL},
            "to": [{"email": email}],
            "subject": payload["subject"],
            "textContent": payload["text"],
        }
    else:
        endpoint = "https://api.resend.com/emails"
        headers["Authorization"] = f"Bearer {settings.RESET_API_KEY}"
    req = Request(endpoint, data=json.dumps(payload).encode(), headers=headers)
    try:
        with urlopen(req, timeout=10):
            pass
    except HTTPError as error:
        with error:
            logger.error("TaskFlow %s email delivery failed provider=%s HTTP=%s code=%s",
                         kind, provider, error.code, provider_error_code(error))
    except (OSError, ValueError) as error:
        logger.error("TaskFlow %s email delivery failed provider=%s error=%s",
                     kind, provider, type(error).__name__)


class ResetThrottle(AnonRateThrottle):
    scope = "recovery"
    rate = "10/min"


class RequestReset(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ResetThrottle]

    def post(self, request):
        email = serializers.EmailField().run_validation(request.data.get("email"))
        if not mail_ready():
            return Response({"detail": "Password recovery is unavailable right now."}, status=503)
        user = User.objects.filter(email=User.objects.normalize_email(email), is_active=True).first()
        if user and user.has_usable_password() and cache.add(f"reset:{user.pk}", True, 60):
            token = default_token_generator.make_token(user)
            link = f"{settings.RESET_ORIGIN}/#reset={user.pk}/{token}"
            pool.submit(deliver, user.email, link)
        return Response(status=202)


class ResetForm(serializers.Serializer):
    uid = serializers.UUIDField()
    token = serializers.CharField(max_length=128)
    password = serializers.CharField(trim_whitespace=False, max_length=4096)


class ConfirmReset(RequestReset):
    @transaction.atomic
    def post(self, request):
        form = ResetForm(data=request.data)
        form.is_valid(raise_exception=True)
        fields = form.validated_data
        user = User.objects.select_for_update().filter(pk=fields["uid"], is_active=True).first()
        if not user or not default_token_generator.check_token(user, fields["token"]):
            return Response({"detail": "Invalid or expired link. Request a new one."}, status=400)
        replace_password(user, fields["password"])
        return Response(status=204)
