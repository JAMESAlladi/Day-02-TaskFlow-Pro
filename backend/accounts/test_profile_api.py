from django.urls import reverse
from rest_framework.test import APITestCase

from .models import User


class ProfileTests(APITestCase):
    url = reverse("profile")

    def setUp(self):
        credentials = dict(email="owner@example.org", password="test-only-pass")
        self.owner = User.objects.create_user(**credentials)
        self.other = User.objects.create_user("other@example.org")
        token = self.client.post("/api/auth/login/", credentials, format="json").data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def test_requires_token(self):
        self.client.credentials()
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.assertEqual(self.client.patch(self.url, {}, format="json").status_code, 401)

    def test_read_own_profile(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], str(self.owner.pk))
        self.assertNotIn("password", response.data)

    def test_edit_only_own_public_fields(self):
        response = self.client.patch(self.url, {
            "first_name": "James", "last_name": "Alladi", "phone_number": "+123456789",
            "id": str(self.other.pk), "email": "changed@example.org",
            "is_staff": True, "is_superuser": True, "is_email_verified": True,
        }, format="json")
        self.assertEqual(response.status_code, 200)
        self.owner.refresh_from_db()
        self.other.refresh_from_db()
        self.assertEqual(self.other.first_name, "")
        self.assertEqual(self.owner.first_name, "James")
        self.assertEqual(self.owner.last_name, "Alladi")
        self.assertEqual(self.owner.phone_number, "+123456789")
        self.assertEqual(self.owner.email, "owner@example.org")
        self.assertFalse(self.owner.is_staff or self.owner.is_superuser or self.owner.is_email_verified)

    def test_password(self):
        url = "/api/auth/password/"
        current = "test-only-pass"
        new = "Cobalt!stream-92-arc"
        token = self.client.post("/api/auth/login/", {"email": self.owner.email, "password": current}).data
        for old, candidate in [("wrong", new), (current, "123"), (current, current)]:
            self.assertEqual(self.client.post(url, {"current_password": old, "new_password": candidate}).status_code, 400)
        self.assertEqual(self.client.post(url, {"current_password": current, "new_password": new}).status_code, 204)
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/refresh/", {"refresh": token["refresh"]}).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/login/", {"email": self.owner.email, "password": new}).status_code, 200)

    def test_picture(self):
        from tempfile import TemporaryDirectory
        from io import BytesIO
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        with TemporaryDirectory() as folder, self.settings(MEDIA_ROOT=folder):
            bad = SimpleUploadedFile("bad.jpg", b"bad")
            self.assertEqual(self.client.patch(self.url, {"profile_picture": bad}).status_code, 400)
            buf = BytesIO()
            Image.new("RGB", (600, 400)).save(buf, "PNG")
            photo = SimpleUploadedFile("test.png", buf.getvalue())
            result = self.client.patch(self.url, {"profile_picture": photo})
            self.assertTrue(result.data["avatar"].startswith("data:image/jpeg;base64,"))
            self.assertIsNone(self.client.patch(self.url, {"profile_picture": None}, format="json").data["avatar"])
