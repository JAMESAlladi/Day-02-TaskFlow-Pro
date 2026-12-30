from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from projects.models import Project
from .models import Notification


class InboxTests(APITestCase):
    url = "/api/notifications/"

    def setUp(self):
        self.owner, self.member, self.other = [
            get_user_model().objects.create_user(f"{name}@example.org")
            for name in ("owner", "member", "other")
        ]
        self.project = Project.objects.create(name="Work", owner=self.owner)
        self.project.members.add(self.member, self.other)
        self.client.force_authenticate(self.owner)
        base = f"/api/projects/{self.project.pk}/tasks/"
        task = self.client.post(base, {"title": "Plan", "assignee": str(self.member.pk)}, format="json")
        self.detail = base + str(task.data["id"]) + "/"

    def test_events(self):
        self.assertEqual(self.client.get(self.url).data["unread"], 0)
        self.client.patch(self.detail, {"priority": "high"})
        self.client.post(self.detail+"comments/", {"body": "Hello"})
        self.client.force_authenticate(self.member)
        self.client.post(self.detail+"comments/", {"body": "Thanks"})
        inbox = self.client.get(self.url).data
        self.assertEqual([i["kind"] for i in inbox["items"]], ["comment", "assigned"])
        self.client.patch(self.url, {"id": inbox["items"][0]["id"]}, format="json")
        self.assertEqual(self.client.get(self.url).data["unread"], 1)
        self.client.patch(self.url, {"all": True}, format="json")
        self.assertEqual(self.client.get(self.url).data["unread"], 0)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get(self.url).data["unread"], 1)

    def test_isolation(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.url).data["items"], [])
        pk = Notification.objects.get().pk
        self.assertEqual(self.client.patch(self.url, {"id": pk}, format="json").status_code, 404)
        self.assertFalse(Notification.objects.get().read)

    def test_reassignment_and_removal(self):
        self.client.patch(self.detail, {"assignee": str(self.other.pk)}, format="json")
        self.assertTrue(Notification.objects.filter(recipient=self.other).exists())
        self.client.delete(f"/api/projects/{self.project.pk}/members/{self.other.pk}/")
        self.assertFalse(Notification.objects.filter(recipient=self.other).exists())
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.url).data["items"], [])
