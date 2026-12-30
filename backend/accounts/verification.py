from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.cache import cache
from django.db import transaction
from rest_framework import serializers
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import User
from .recovery import ResetThrottle, deliver, mail_ready, pool


class VerificationToken(PasswordResetTokenGenerator):
    key_salt = "taskflow.email.verification"

    def _make_hash_value(self, user, timestamp):
        # Signing in before opening the email must leave the link usable.
        return f"{user.pk}:{timestamp}:{user.password}:{user.email}:{user.is_email_verified}"


tokens = VerificationToken()


def queue_verification(user):
    if user.is_email_verified or not mail_ready():
        return
    if cache.add(f"verify:{user.pk}", True, 60):
        link = f"{settings.RESET_ORIGIN}/#verify={user.pk}/{tokens.make_token(user)}"
        pool.submit(deliver, user.email, link, verification=True)


class SendVerification(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if not mail_ready():
            return Response(status=503)
        queue_verification(request.user)
        return Response(status=204)


class VerificationForm(serializers.Serializer):
    uid = serializers.UUIDField()
    token = serializers.CharField(max_length=128)


class ConfirmEmail(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ResetThrottle]

    @transaction.atomic
    def post(self, request):
        form = VerificationForm(data=request.data)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        user = User.objects.select_for_update().filter(
            pk=data["uid"], is_active=True, is_email_verified=False
        ).first()
        if not user or not tokens.check_token(user, data["token"]):
            return Response(status=400)
        user.is_email_verified = True
        user.save(update_fields=["is_email_verified"])
        return Response(status=204)
