"""Serializers for defects."""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Attachment, Bug, BugComment, BugHistory
from .services import BugLifecycleService

User = get_user_model()


class BugCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)

    class Meta:
        model = BugComment
        fields = ["id", "bug", "author", "author_name", "body", "created_at", "updated_at"]
        read_only_fields = ["id", "bug", "author", "created_at", "updated_at"]


class BugHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source="changed_by.full_name", read_only=True)

    class Meta:
        model = BugHistory
        fields = ["id", "bug", "changed_by", "changed_by_name", "field_name", "old_value", "new_value", "note", "changed_at"]


class AttachmentSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source="uploaded_by.full_name", read_only=True)

    class Meta:
        model = Attachment
        fields = [
            "id",
            "bug",
            "test_run_case",
            "file",
            "original_name",
            "mime_type",
            "file_size_bytes",
            "uploaded_by",
            "uploaded_by_name",
            "uploaded_at",
        ]
        read_only_fields = [
            "id",
            "bug",
            "test_run_case",
            "original_name",
            "mime_type",
            "file_size_bytes",
            "uploaded_by",
            "uploaded_at",
        ]


class BugSerializer(serializers.ModelSerializer):
    reported_by_name = serializers.CharField(source="reported_by.full_name", read_only=True)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    test_run_case_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1), write_only=True, required=False, default=list
    )
    linked_test_run_case_ids = serializers.SerializerMethodField()

    class Meta:
        model = Bug
        fields = [
            "id",
            "project",
            "bug_code",
            "title",
            "description",
            "steps_to_reproduce",
            "expected_behavior",
            "actual_behavior",
            "environment",
            "severity",
            "priority",
            "status",
            "reported_by",
            "reported_by_name",
            "assigned_to",
            "assigned_to_name",
            "test_run_case_ids",
            "linked_test_run_case_ids",
            "resolved_at",
            "closed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "project",
            "bug_code",
            "status",
            "reported_by",
            "resolved_at",
            "closed_at",
            "created_at",
            "updated_at",
        ]

    def get_linked_test_run_case_ids(self, obj) -> list[int]:
        return list(obj.linked_executions.values_list("test_run_case_id", flat=True))

    def create(self, validated_data):
        return BugLifecycleService.create_bug(
            project=self.context["project"],
            validated_data=validated_data,
            reported_by=self.context["request"].user,
        )

    def update(self, instance, validated_data):
        validated_data.pop("test_run_case_ids", None)
        old_assignee_id = instance.assigned_to_id
        old_severity = instance.severity
        updated = super().update(instance, validated_data)
        user = self.context["request"].user

        if updated.assigned_to_id != old_assignee_id:
            BugHistory.objects.create(
                bug=updated,
                changed_by=user,
                field_name="assigned_to",
                old_value=str(old_assignee_id or ""),
                new_value=str(updated.assigned_to_id or ""),
            )
        if updated.severity != old_severity:
            BugHistory.objects.create(
                bug=updated,
                changed_by=user,
                field_name="severity",
                old_value=old_severity,
                new_value=updated.severity,
            )
        return updated


class BugTransitionSerializer(serializers.Serializer):
    target_status = serializers.ChoiceField(choices=Bug.Status.choices)
    note = serializers.CharField(required=False, allow_blank=True, default="")
