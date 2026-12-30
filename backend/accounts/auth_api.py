from .recovery import RequestReset, ConfirmReset
from django.contrib.auth.password_validation import validate_password
from django.db import IntegrityError, transaction
from django.urls import path
from rest_framework import serializers
from rest_framework.generics import CreateAPIView
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.views import (
    TokenBlacklistView, TokenObtainPairView, TokenRefreshView,
)

from .models import User
from .verification import ConfirmEmail, SendVerification, queue_verification


class RegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    class Meta:
        model = User
        fields = ("id", "email", "password", "first_name", "last_name")

    def validate_email(self, value):
        value = User.objects.normalize_email(value)
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("This email is already registered.")
        return value

    def validate(self, attrs):
        validate_password(attrs["password"], User(**attrs))
        return attrs

    def create(self, validated_data):
        try:
            with transaction.atomic():
                user = User.objects.create_user(**validated_data)
                transaction.on_commit(lambda: queue_verification(user))
                return user
        except IntegrityError:
            if User.objects.filter(email=validated_data["email"]).exists():
                raise serializers.ValidationError({"email": "This email is already registered."})
            raise


class RegisterView(CreateAPIView):
    serializer_class = RegistrationSerializer
    permission_classes = [AllowAny]
    authentication_classes = []


urlpatterns = [
    path("verify/", ConfirmEmail.as_view()),
    path("verify/send/", SendVerification.as_view()),
    path("reset/", RequestReset.as_view()),
    path("reset/confirm/", ConfirmReset.as_view()),
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", TokenObtainPairView.as_view(), name="login"),
    path("refresh/", TokenRefreshView.as_view(), name="refresh"),
    path("logout/", TokenBlacklistView.as_view(), name="logout"),
]
