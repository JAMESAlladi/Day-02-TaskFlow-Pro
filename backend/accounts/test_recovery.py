from io import BytesIO
from urllib.error import HTTPError
import json
from django.test import SimpleTestCase
from .recovery import deliver
from unittest.mock import patch

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import User


@override_settings(BREVO_API_KEY="", RESET_API_KEY="mock", RESET_FROM="app@example.org", RESET_ORIGIN="https://example.org")
class RecoveryTests(APITestCase):
    @patch("accounts.recovery.pool.submit")
    def test_reset(self, submit):
        cache.clear()
        user = User.objects.create_user("u@example.org", "Old-passphrase-432")
        path = "/api/auth/reset/"
        for email in ["unknown@example.org", user.email, user.email]:
            self.assertEqual(self.client.post(path, {"email": email}).status_code, 202)
        submit.assert_called_once()
        link = submit.call_args.args[2]
        self.assertTrue(link.startswith("https://example.org/#reset="))
        uid, token = link.split("#reset=")[1].split("/")
        body = {"uid": uid, "token": token, "password": "123"}
        confirm = path + "confirm/"
        self.assertEqual(self.client.post(confirm, body).status_code, 400)
        body["password"] = "Cedar-lantern-7819"
        with self.settings(PASSWORD_RESET_TIMEOUT=-1):
            self.assertEqual(self.client.post(confirm, body).status_code, 400)
        self.assertEqual(self.client.post(confirm, body).status_code, 204)
        user.refresh_from_db()
        self.assertTrue(user.check_password(body["password"]))
        body["password"] = "Different-lantern-9374"
        self.assertEqual(self.client.post(confirm, body).status_code, 400)


@override_settings(BREVO_API_KEY="", RESET_API_KEY="mock", RESET_FROM="app@example.org")
class DeliveryTests(SimpleTestCase):
    @patch("accounts.recovery.urlopen")
    def test_resend_default(self, send):
        deliver("user@example.org", "https://example.org/#reset=test")
        request = send.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.resend.com/emails")
        self.assertEqual(request.get_header("Authorization"), "Bearer mock")
        self.assertEqual(json.loads(request.data)["to"], ["user@example.org"])

    @override_settings(BREVO_API_KEY="test", BREVO_FROM_EMAIL="sender@example.org")
    @patch("accounts.recovery.urlopen")
    def test_brevo(self, send):
        link = "https://example.org/#reset=test"
        deliver("user@example.org", link)
        request = send.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.brevo.com/v3/smtp/email")
        self.assertEqual(request.get_header("Api-key"), "test")
        self.assertIsNone(request.get_header("Authorization"))
        body = json.loads(request.data)
        self.assertEqual(body["sender"]["email"], "sender@example.org")
        self.assertEqual(body["to"], [{"email": "user@example.org"}])
        self.assertIn(link, body["textContent"])

    @override_settings(BREVO_API_KEY="private-key", BREVO_FROM_EMAIL="sender@example.org")
    @patch("accounts.recovery.urlopen")
    def test_private_http_diagnostics(self, send):
        for body, expected in [
            (b'{"code":"unauthorized","message":"private"}', "unauthorized"),
            (b'{"code":"private"}', "unknown"),
            (b'private', "unknown"),
        ]:
            send.side_effect = HTTPError("https://example.org", 401, "private", {}, BytesIO(body))
            with self.assertLogs("accounts.recovery", level="ERROR") as logs:
                deliver("private@example.org", "https://example.org/#reset=private")
            self.assertIn(f"provider=brevo HTTP=401 code={expected}", logs.output[0])
            self.assertNotIn("private", str(logs.output))

    @patch("accounts.recovery.urlopen", side_effect=TimeoutError("private"))
    def test_private_timeout(self, send):
        with self.assertLogs("accounts.recovery", level="ERROR") as logs:
            deliver("private@example.org", "private")
        self.assertIn("provider=resend error=TimeoutError", logs.output[0])
        self.assertNotIn("private", str(logs.output))
