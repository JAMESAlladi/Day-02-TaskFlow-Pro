from django.contrib.auth import get_user_model
from django.db import transaction
from notifications.models import Notification
from django.db.models import Q
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Project
from .serializers import MemberSerializer, ProjectSerializer


class OwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        return request.method in permissions.SAFE_METHODS or obj.owner_id == request.user.pk


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated, OwnerOrReadOnly]
    lookup_value_converter = "uuid"

    def get_queryset(self):
        user = self.request.user
        return Project.objects.filter(
            Q(owner=user) | Q(members=user)
        ).distinct().select_related("owner").prefetch_related("members")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["post"], url_path="members", serializer_class=MemberSerializer)
    def add_member(self, request, pk=None):
        project = self.get_object()
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        member = get_object_or_404(get_user_model(), is_active=True,
                                   email=data.validated_data["email"].lower())
        if member.pk == project.owner_id:
            raise ValidationError({"email": "The owner already has access."})
        project.members.add(member)
        return Response({"id": member.pk})

    @action(detail=True, methods=["delete"], url_path="members/<uuid:member_id>")
    @transaction.atomic
    def remove_member(self, request, pk=None, member_id=None):
        project = self.get_object()
        Project.objects.select_for_update().get(pk=project.pk)
        project.members.remove(get_object_or_404(project.members, pk=member_id))
        Notification.objects.filter(task__project=project, recipient_id=member_id).delete()
        project.tasks.filter(assignee_id=member_id).update(assignee=None, updated_at=timezone.now())
        return Response(status=204)
