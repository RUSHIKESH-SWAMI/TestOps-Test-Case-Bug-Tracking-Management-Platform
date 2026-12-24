"""Serializers for projects and project members."""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Project, ProjectMember
from .services import ProjectService

User = get_user_model()


class ProjectMemberSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    role_code = serializers.CharField(source="user.role.code", read_only=True)

    class Meta:
        model = ProjectMember
        fields = ["id", "user_id", "email", "full_name", "role_code", "assigned_at"]


class ProjectMemberAddSerializer(serializers.Serializer):
    user_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True),
        source="user",
    )


class ProjectSerializer(serializers.ModelSerializer):
    manager_name = serializers.CharField(source="manager.full_name", read_only=True)
    member_count = serializers.IntegerField(source="members.count", read_only=True)
    manager = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True),
        required=False,
    )

    class Meta:
        model = Project
        fields = [
            "id",
            "name",
            "project_key",
            "description",
            "status",
            "start_date",
            "end_date",
            "manager",
            "manager_name",
            "member_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def to_internal_value(self, data):
        if isinstance(data, dict) and isinstance(data.get("project_key"), str):
            data = data.copy()
            data["project_key"] = data["project_key"].upper().strip()
        return super().to_internal_value(data)

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot be earlier than start date."})
        return attrs

    def create(self, validated_data):
        request = self.context.get("request")
        created_by = request.user if request else None
        return ProjectService.create_project(validated_data, created_by=created_by)
