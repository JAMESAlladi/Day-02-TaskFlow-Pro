from unittest.mock import patch

from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import User


@override_settings(BREVO_API_KEY="mock", BREVO_FROM_EMAIL="sender@example.org",
                   RESET_ORIGIN="https://example.org")
class VerificationTests(APITestCase):
    @patch("accounts.verification.pool.submit")
    def test_registration_and_confirmation(self, submit):
        cache.clear()
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post("/api/auth/register/", {
                "email": "tester@example.org", "password": "River-candle-75419",
                "first_name": "Test", "last_name": "Account",
            })
        self.assertEqual(response.status_code, 201, response.data)
        user = User.objects.get(email="tester@example.org")
        self.assertFalse(user.is_email_verified)
        self.assertTrue(submit.call_args.kwargs["verification"])
        uid, token = submit.call_args.args[2].split("#verify=")[1].split("/")
        path = "/api/auth/verify/"
        data = {"uid": uid, "token": token}
        self.assertFalse(default_token_generator.check_token(user, token))
        with self.settings(PASSWORD_RESET_TIMEOUT=-1):
            self.assertEqual(self.client.post(path, data).status_code, 400)
        self.assertEqual(self.client.post(path, dict(data, token=default_token_generator.make_token(user))).status_code, 400)
        self.assertEqual(self.client.post(path, data).status_code, 204)
        user.refresh_from_db()
        self.assertTrue(user.is_email_verified)
        self.assertEqual(self.client.post(path, data).status_code, 400)

    @patch("accounts.verification.pool.submit")
    def test_resend(self, submit):
        user = User.objects.create_user("tester@example.org", "River-candle-75419")
        path = "/api/auth/verify/send/"
        self.assertIn(self.client.post(path).status_code, (401, 403))
        self.client.force_authenticate(user)
        for _ in range(2):
            self.assertEqual(self.client.post(path, {"email": "other@example.org"}).status_code, 204)
        submit.assert_called_once()
        self.assertEqual(submit.call_args.args[1], user.email)
