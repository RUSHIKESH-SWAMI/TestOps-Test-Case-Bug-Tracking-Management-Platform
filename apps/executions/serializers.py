"""Serializers for executions."""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import TestRun, TestRunCase
from .services import ExecutionService

User = get_user_model()


class TestRunCaseSerializer(serializers.ModelSerializer):
    test_case_code = serializers.CharField(source="test_case.test_case_code", read_only=True)
    executed_by_name = serializers.CharField(source="executed_by.full_name", read_only=True, default=None)
    test_run_name = serializers.CharField(source="test_run.name", read_only=True)
    release_version = serializers.CharField(source="test_run.release_version", read_only=True)

    class Meta:
        model = TestRunCase
        fields = [
            "id",
            "test_run",
            "test_run_name",
            "release_version",
            "test_case",
            "test_case_code",
            "test_case_title_snapshot",
            "expected_result_snapshot",
            "status",
            "actual_result",
            "comment",
            "executed_by",
            "executed_by_name",
            "executed_at",
        ]
        read_only_fields = [
            "id",
            "test_run",
            "test_case",
            "test_case_title_snapshot",
            "expected_result_snapshot",
            "executed_by",
            "executed_at",
        ]


class TestRunCaseRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = TestRunCase
        fields = ["status", "actual_result", "comment"]


class TestRunSerializer(serializers.ModelSerializer):
    stats = serializers.SerializerMethodField()
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)

    class Meta:
        model = TestRun
        fields = [
            "id",
            "project",
            "test_suite",
            "name",
            "release_version",
            "status",
            "assigned_to",
            "assigned_to_name",
            "created_by",
            "started_at",
            "completed_at",
            "created_at",
            "stats",
        ]
        read_only_fields = ["id", "project", "created_by", "started_at", "completed_at", "created_at"]

    def get_stats(self, obj) -> dict:
        return ExecutionService.get_run_statistics(obj.id)


class TestRunCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    release_version = serializers.CharField(max_length=50, required=False, default="")
    suite_id = serializers.IntegerField(required=False, allow_null=True)
    test_case_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1), required=False, default=list
    )
    assigned_to = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True), required=False, allow_null=True
    )

    def create(self, validated_data):
        return ExecutionService.create_test_run(
            project=self.context["project"],
            validated_data=validated_data,
            created_by=self.context["request"].user,
        )
