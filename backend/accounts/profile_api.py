import base64
from io import BytesIO
from uuid import uuid4

from django.contrib.auth.password_validation import validate_password
from django.core.files.base import ContentFile
from django.db import transaction
from PIL import Image, ImageOps
from rest_framework import serializers
from rest_framework.generics import RetrieveUpdateAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from .models import User


class ProfileSerializer(serializers.ModelSerializer):
    profile_picture = serializers.FileField(required=False, write_only=True, allow_null=True)
    avatar = serializers.SerializerMethodField()

    class Meta:
        model = User
        read_only_fields = ("id", "email", "is_email_verified", "date_joined", "updated_at")
        fields = read_only_fields + ("first_name", "last_name", "phone_number", "profile_picture", "avatar")

    def get_avatar(self, user):
        if not user.profile_picture:
            return None
        with user.profile_picture.open("rb") as file:
            return "data:image/jpeg;base64," + base64.b64encode(file.read()).decode()

    def validate_profile_picture(self, file):
        if file is None:
            return None
        if file.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Choose a photo up to 5 MB.")
        try:
            with Image.open(file, formats=["JPEG", "PNG", "WEBP"]) as image:
                if image.width * image.height > 16000000:
                    raise serializers.ValidationError("Choose a photo under 16 megapixels.")
                image.thumbnail((512, 512))
                photo = ImageOps.exif_transpose(image).convert("RGB")
                photo.info.clear()
                output = BytesIO()
                photo.save(output, "JPEG", quality=85)
        except (ValueError, OSError, Image.DecompressionBombError, SyntaxError):
            raise serializers.ValidationError("Choose a valid JPEG, PNG or WebP photo.")
        return ContentFile(output.getvalue(), name=f"{uuid4()}.jpg")

    def update(self, instance, validated_data):
        old = instance.profile_picture
        for key, value in validated_data.items():
            setattr(instance, key, value)
        instance.save(update_fields=[*validated_data, "updated_at"])
        if old and old.name != instance.profile_picture.name:
            transaction.on_commit(lambda: old.storage.delete(old.name), robust=True)
        return instance


class ProfileView(RetrieveUpdateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ProfileSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class PasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(trim_whitespace=False, write_only=True)
    new_password = serializers.CharField(trim_whitespace=False, write_only=True)


class PasswordView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        form = PasswordSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        user = User.objects.select_for_update().get(pk=request.user.pk)
        current = form.validated_data["current_password"]
        new = form.validated_data["new_password"]
        if not user.check_password(current):
            raise serializers.ValidationError("Current password is incorrect.")
        if new == current:
            raise serializers.ValidationError("Choose a different password.")
        from django.core.exceptions import ValidationError
        try:
            validate_password(new, user)
        except ValidationError as exc:
            raise serializers.ValidationError(exc.messages)
        user.set_password(new)
        user.save(update_fields=["password", "updated_at"])
        for token in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=token)
        return Response(status=204)
