from datetime import timedelta

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from projects.models import Project


class DashboardTests(APITestCase):
    url = reverse("dashboard")

    def setUp(self):
        self.user, self.other, self.third = [
            get_user_model().objects.create_user(f"{name}@example.org")
            for name in ("owner", "member", "third")
        ]
        self.client.force_authenticate(self.user)

    def test_requires_authentication(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_empty(self):
        data = self.client.get(self.url).data
        self.assertEqual(data["total_projects"], 0)
        self.assertEqual(data["completion_rate_percent"], 0)
        self.assertEqual(sum(data["by_status"].values()), 0)

    def test_counts_and_deadlines(self):
        today = timezone.localdate()
        yesterday = today - timedelta(days=1)
        project = Project.objects.create(owner=self.user, name="Owned")
        project.members.add(self.other, self.third)
        project.tasks.create(title="Late", due_date=yesterday, assignee=self.user)
        project.tasks.create(title="Finished", status="done", due_date=yesterday, assignee=self.user)
        project.tasks.create(title="Today", status="review", due_date=today)
        project.tasks.create(title="Undated", status="in_progress", assignee=self.other)
        self.assertEqual(self.client.get(self.url).data, {
            "total_projects": 1, "total_tasks": 4, "completed_tasks": 1,
            "pending_tasks": 3, "overdue_tasks": 1, "assigned_to_me_pending": 1,
            "completion_rate_percent": 25,
            "by_status": {"todo": 1, "in_progress": 1, "review": 1, "done": 1},
        })

    def test_membership_scope(self):
        shared = Project.objects.create(owner=self.other, name="Shared")
        shared.members.add(self.user)
        shared.tasks.create(title="Visible")
        private = Project.objects.create(owner=self.other, name="Private")
        private.tasks.create(title="Hidden", status="done")
        data = self.client.get(self.url).data
        self.assertEqual(data["total_projects"], 1)
        self.assertEqual(data["total_tasks"], 1)
        self.assertEqual(data["completed_tasks"], 0)
        shared.members.remove(self.user)
        self.assertEqual(self.client.get(self.url).data["total_tasks"], 0)
