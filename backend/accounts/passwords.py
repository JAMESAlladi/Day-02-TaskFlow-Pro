from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from rest_framework import serializers
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken


def replace_password(user, new):
    if user.check_password(new):
        raise serializers.ValidationError("Choose a different password.")
    try:
        validate_password(new, user)
    except ValidationError as exc:
        raise serializers.ValidationError(exc.messages)
    user.set_password(new)
    user.save(update_fields=["password", "updated_at"])
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)
