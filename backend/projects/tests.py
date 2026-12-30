from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Project


class ProjectTests(APITestCase):
    url = "/api/projects/"

    def setUp(self):
        self.owner, self.member, self.other = [
            get_user_model().objects.create_user(f"{name}@example.org")
            for name in ("owner", "member", "other")
        ]
        self.project = Project.objects.create(name="Private", owner=self.owner)
        self.detail = f"{self.url}{self.project.pk}/"
        self.team = self.detail + "members/"
        self.client.force_authenticate(self.owner)

    def test_anonymous(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.assertEqual(self.client.post(self.url, {"name": "Test"}).status_code, 401)

    def test_owner_crud(self):
        response = self.client.post(self.url, {
            "name": "Launch", "owner": str(self.other.pk), "members": [str(self.other.pk)]
        }, format="json")
        self.assertEqual(response.status_code, 201)
        project = Project.objects.get(pk=response.data["id"])
        self.assertEqual(project.owner, self.owner)
        self.assertFalse(project.members.exists())
        self.assertEqual(len(self.client.get(self.url).data), 2)
        edit = self.client.patch(self.detail, {"name": "Updated"})
        self.assertEqual(edit.data["name"], "Updated")
        self.assertEqual(self.client.delete(self.detail).status_code, 204)
        self.assertFalse(Project.objects.filter(pk=self.project.pk).exists())

    def test_outsider(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.url).data, [])
        self.assertEqual(self.client.get(self.detail).status_code, 404)
        self.assertEqual(self.client.post(self.team, {"email": self.other.email}).status_code, 404)
        self.assertEqual(self.client.delete(self.detail).status_code, 404)

    def test_team_access(self):
        for _ in range(2):
            added = self.client.post(self.team, {"email": self.member.email.upper()})
            self.assertEqual(added.status_code, 200)
        self.assertEqual(self.project.members.count(), 1)
        removal = f"{self.team}{self.member.pk}/"
        self.client.force_authenticate(self.member)
        self.assertEqual(len(self.client.get(self.url).data), 1)
        self.assertEqual(self.client.get(self.detail).status_code, 200)
        self.assertEqual(self.client.patch(self.detail, {"name": "Changed"}).status_code, 403)
        self.assertEqual(self.client.delete(self.detail).status_code, 403)
        self.assertEqual(self.client.post(self.team, {"email": self.other.email}).status_code, 403)
        self.assertEqual(self.client.delete(removal).status_code, 403)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(removal).status_code, 204)
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.get(self.detail).status_code, 404)

    def test_validation(self):
        self.assertEqual(self.client.post(self.url, {"name": " "}).status_code, 400)
        self.assertEqual(self.client.post(self.team, {"email": self.owner.email}).status_code, 400)
        self.assertEqual(self.client.post(self.team, {"email": "missing@example.org"}).status_code, 404)
