from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from projects.models import Project
from tasks.models import Task


class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        projects = Project.objects.filter(Q(owner=user) | Q(members=user)).distinct()
        tasks = Task.objects.filter(project_id__in=projects.values("pk"))
        unfinished = ~Q(status=Task.Status.DONE)
        counts = tasks.aggregate(
            total=Count("pk"),
            overdue=Count("pk", filter=unfinished & Q(due_date__lt=timezone.localdate())),
            assigned_to_me_pending=Count("pk", filter=unfinished & Q(assignee=user)),
            **{status.value: Count("pk", filter=Q(status=status)) for status in Task.Status},
        )
        total = counts["total"]
        done = counts["done"]
        return Response({
            "total_projects": projects.count(),
            "total_tasks": total,
            "completed_tasks": done,
            "pending_tasks": total - done,
            "overdue_tasks": counts["overdue"],
            "assigned_to_me_pending": counts["assigned_to_me_pending"],
            "completion_rate_percent": round(100 * done / total, 2) if total else 0,
            "by_status": {status.value: counts[status.value] for status in Task.Status},
        })
