from uuid import UUID

from django.contrib.auth import authenticate
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.urls import reverse

from .models import User


class UserTests(TestCase):
    def test_login(self):
        user = User.objects.create_user("Alice@example.org", "test-password")
        self.assertIsInstance(user.pk, UUID)
        self.assertFalse(user.is_email_verified)
        self.assertEqual(authenticate(email="ALICE@example.org", password="test-password"), user)
        self.assertIsNone(authenticate(email=user.email, password="wrong"))

    def test_duplicate(self):
        User.objects.create_user("alice@example.org")
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create_user("Alice@example.org")

    def test_missing_email(self):
        with self.assertRaises(ValueError):
            User.objects.create_user("  ")

    def test_admin(self):
        admin = User.objects.create_superuser("admin@example.org", "test-password")
        self.client.force_login(admin)
        for page, args in [("add", []), ("change", [admin.pk])]:
            url = reverse("admin:accounts_user_" + page, args=args)
            self.assertEqual(self.client.get(url).status_code, 200)
