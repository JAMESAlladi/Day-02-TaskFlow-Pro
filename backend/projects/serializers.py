from rest_framework import serializers

from .models import Project


class ProjectSerializer(serializers.ModelSerializer):
    team = serializers.SerializerMethodField()

    def get_team(self, obj):
        return [{"id": str(user.pk), "name": user.get_full_name() or f"Member {str(user.pk)[:8]}"}
                for user in [obj.owner, *obj.members.all()] if user.is_active]

    class Meta:
        model = Project
        read_only_fields = ("id", "team", "owner", "members", "created_at", "updated_at")
        fields = ("name", "description") + read_only_fields


class MemberSerializer(serializers.Serializer):
    email = serializers.EmailField()
