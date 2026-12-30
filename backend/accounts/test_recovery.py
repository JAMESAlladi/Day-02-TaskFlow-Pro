from unittest.mock import patch

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import User


@override_settings(RESET_API_KEY="mock", RESET_FROM="app@example.org", RESET_ORIGIN="https://example.org")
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
