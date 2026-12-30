from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from projects.models import Project
from .models import Notification


class Inbox(APIView):
    permission_classes = [IsAuthenticated]

    def visible(self):
        user = self.request.user
        projects = Project.objects.filter(Q(owner=user) | Q(members=user))
        return Notification.objects.filter(recipient=user, task__project__in=projects)

    def get(self, request):
        items = self.visible()
        return Response({
            "unread": items.filter(read=False).count(),
            "items": [
                {"id": item.pk, "kind": item.kind, "read": item.read,
                 "title": item.task.title, "project": item.task.project.name,
                 "created_at": item.created_at}
                for item in items.select_related("task__project").order_by("read", "-id")[:50]
            ],
        })

    def patch(self, request):
        items = self.visible()
        if request.data.get("all") is True:
            items.filter(read=False).update(read=True)
        else:
            pk = request.data.get("id")
            if type(pk) is not int or not 0 < pk < 2**63:
                return Response({"detail": "Expected a notification ID."}, status=400)
            item = get_object_or_404(items, pk=pk)
            item.read = True
            item.save(update_fields=["read"])
        return Response(status=204)
