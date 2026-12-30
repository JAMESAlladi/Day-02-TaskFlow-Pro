from rest_framework.test import APITestCase

from .models import User


class AuthTests(APITestCase):
    credentials = {"email": "test@example.com", "password": "River-cloud!73-piano"}

    def post(self, action, data):
        return self.client.post(f"/api/auth/{action}/", data, format="json")

    def test_flow(self):
        result = self.post("register", dict(self.credentials, is_staff=True))
        self.assertEqual(result.status_code, 201, result.data)
        self.assertNotIn("password", result.data)
        self.assertFalse(User.objects.get().is_staff)
        login = self.post("login", self.credentials)
        self.assertEqual(login.status_code, 200)
        self.assertIn("access", login.data)
        token = {"refresh": login.data["refresh"]}
        self.assertIn("access", self.post("refresh", token).data)
        self.assertEqual(self.post("logout", token).status_code, 200)
        self.assertEqual(self.post("refresh", token).status_code, 401)

    def test_duplicate_email(self):
        User.objects.create_user(**self.credentials)
        result = self.post("register", dict(self.credentials, email="TEST@example.com"))
        self.assertEqual(result.status_code, 400)

    def test_weak_password(self):
        result = self.post("register", dict(self.credentials, password="123"))
        self.assertEqual(result.status_code, 400)
        self.assertFalse(User.objects.exists())

    def test_bad_password(self):
        User.objects.create_user(**self.credentials)
        self.assertEqual(self.post("login", dict(self.credentials, password="wrong")).status_code, 401)
