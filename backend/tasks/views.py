from django.db import transaction
from notifications.models import Notification
from django.shortcuts import get_object_or_404
from django.utils.functional import cached_property
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import SAFE_METHODS, IsAuthenticated

from projects.models import Project
from .models import Comment, Task


class CommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    def get_author_name(self, obj):
        if obj.author is None:
            return "Deleted user"
        return obj.author.get_full_name() or f"Member {str(obj.author_id)[:8]}"

    class Meta:
        model = Comment
        fields = ("id", "body", "author_name", "created_at")


class TaskSerializer(serializers.ModelSerializer):
    assignee = serializers.UUIDField(source="assignee_id", required=False, allow_null=True)

    class Meta:
        model = Task
        fields = ("id", "project", "title", "description", "status", "priority",
                  "due_date", "assignee", "created_at", "updated_at")
        read_only_fields = ("project", "created_at", "updated_at")

    def validate_assignee(self, value):
        project = self.context["view"].project
        if value is None or value == project.owner_id:
            return value
        if not project.members.filter(pk=value, is_active=True).exists():
            raise serializers.ValidationError("Choose the owner or an active project member.")
        return value


class TaskViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = TaskSerializer
    lookup_value_converter = "uuid"
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ("status", "priority")

    @cached_property
    def project(self):
        user = self.request.user
        projects = Project.objects.all()
        if self.request.method not in SAFE_METHODS:
            projects = projects.select_for_update()
        project = get_object_or_404(projects, pk=self.kwargs["project_id"])
        if project.owner_id != user.pk and not project.members.filter(pk=user.pk).exists():
            raise NotFound()
        return project

    def get_queryset(self):
        return Task.objects.filter(project=self.project)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        if self.project.owner_id != request.user.pk:
            raise PermissionDenied()
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        task = serializer.save(project=self.project)
        Notification.notify(task, self.request.user, "assigned")

    def perform_update(self, serializer):
        previous = serializer.instance.assignee_id
        task = serializer.save()
        if task.assignee_id != previous:
            Notification.notify(task, self.request.user, "assigned")

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        if self.project.owner_id != request.user.pk:
            task = self.get_object()
            if (task.assignee_id != request.user.pk or request.method != "PATCH"
                    or not isinstance(request.data, dict) or set(request.data) != {"status"}):
                raise PermissionDenied()
        return super().update(request, *args, **kwargs)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        if self.project.owner_id != request.user.pk:
            raise PermissionDenied()
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["get", "post"], serializer_class=CommentSerializer)
    @transaction.atomic
    def comments(self, request, **kwargs):
        task = self.get_object()
        if request.method == "GET":
            return Response(self.get_serializer(task.comments.select_related("author"), many=True).data)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(task=task, author=request.user)
        Notification.notify(task, request.user, "comment")
        return Response(serializer.data, status=201)
