from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from projects.models import Project


class TaskTests(APITestCase):
    def setUp(self):
        self.owner, self.member, self.other = [
            get_user_model().objects.create_user(f"{name}@example.org")
            for name in ("owner", "member", "other")
        ]
        self.project = Project.objects.create(name="First", owner=self.owner)
        self.project.members.add(self.member)
        self.url = f"/api/projects/{self.project.pk}/tasks/"
        self.task = self.project.tasks.create(title="Design", assignee=self.member)
        self.detail = f"{self.url}{self.task.pk}/"
        self.client.force_authenticate(self.owner)

    def test_owner(self):
        data = dict(title="Build", priority="high", due_date="2030-02-01",
                    assignee=str(self.owner.pk))
        result = self.client.post(self.url, data, format="json")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["due_date"], data["due_date"])
        self.assertEqual(result.data["assignee"], data["assignee"])
        self.assertEqual(len(self.client.get(self.url + "?priority=high&status=todo").data), 1)
        update = self.client.patch(self.detail, {"assignee": None, "status": "review"}, format="json")
        self.assertEqual(update.data["status"], "review")
        self.assertIsNone(update.data["assignee"])
        self.assertEqual(self.client.delete(self.detail).status_code, 204)

    def test_validation(self):
        for field, value in (("title", " "), ("priority", "bad"), ("status", "bad"),
                             ("due_date", "2030-02-30"), ("assignee", str(self.other.pk))):
            with self.subTest(field=field):
                response = self.client.patch(self.detail, {field: value}, format="json")
                self.assertEqual(response.status_code, 400)

    def test_assignee(self):
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.get(self.detail).status_code, 200)
        self.assertEqual(self.client.patch(self.detail, {"status": "in_progress"}).status_code, 200)
        self.assertEqual(self.client.patch(self.detail, {"title": "Changed"}).status_code, 403)
        self.assertEqual(self.client.delete(self.detail).status_code, 403)
        self.assertEqual(self.client.post(self.url, {"title": "New"}).status_code, 403)
        self.task.refresh_from_db()
        self.assertEqual(self.task.status, "in_progress")
        self.task.assignee = None
        self.task.save()
        self.assertEqual(self.client.patch(self.detail, {"status": "done"}).status_code, 403)

    def test_isolation(self):
        second = Project.objects.create(name="Second", owner=self.owner)
        self.assertEqual(self.client.get(f"/api/projects/{second.pk}/tasks/{self.task.pk}/").status_code, 404)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.assertEqual(self.client.patch(self.detail, {"status": "done"}).status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_removed_member(self):
        url = f"/api/projects/{self.project.pk}/members/{self.member.pk}/"
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.task.refresh_from_db()
        self.assertIsNone(self.task.assignee)
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.get(self.detail).status_code, 404)

    def test_comment_access_and_author(self):
        url = self.detail + "comments/"
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.post(url, {"body": "  "}).status_code, 400)
        result = self.client.post(url, {"body": "Ready", "author": str(self.owner.pk)})
        self.assertEqual(result.status_code, 201)
        self.assertEqual(self.task.comments.get().author, self.member)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get(url).data[0]["body"], "Ready")
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(url, {"body": "Hidden"}).status_code, 404)

    def test_edit_assign_move_and_delete(self):
        result = self.client.patch(self.detail, {"title": "Edited", "assignee": str(self.owner.pk)}, format="json")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(self.client.patch(self.detail, {"status": "in_progress"}, format="json").status_code, 200)
        saved = self.client.get(self.url).json()[0]
        self.assertEqual(saved["status"], "in_progress")
        self.assertEqual(saved["title"], "Edited")
        self.assertEqual(saved["assignee"], str(self.owner.pk))
        self.assertEqual(self.client.delete(self.detail).status_code, 204)
        self.assertEqual(self.client.get(self.url).data, [])
