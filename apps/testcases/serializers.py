"""Serializers for testcases and test steps."""
from rest_framework import serializers

from .models import TestCase, TestStep
from .services import TestCaseService


class TestStepSerializer(serializers.ModelSerializer):
    class Meta:
        model = TestStep
        fields = ["id", "step_number", "action", "expected_result"]
        read_only_fields = ["id"]


class TestCaseSerializer(serializers.ModelSerializer):
    steps = TestStepSerializer(many=True, required=False)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True)
    updated_by_name = serializers.CharField(source="updated_by.full_name", read_only=True, default=None)

    class Meta:
        model = TestCase
        fields = [
            "id",
            "project",
            "test_case_code",
            "title",
            "module",
            "priority",
            "test_type",
            "preconditions",
            "expected_result",
            "is_archived",
            "steps",
            "created_by",
            "created_by_name",
            "updated_by",
            "updated_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "project",
            "test_case_code",
            "created_by",
            "updated_by",
            "created_at",
            "updated_at",
        ]

    def create(self, validated_data):
        return TestCaseService.create_test_case(
            project=self.context["project"],
            validated_data=validated_data,
            created_by=self.context["request"].user,
        )

    def update(self, instance, validated_data):
        return TestCaseService.update_test_case(
            instance=instance,
            validated_data=validated_data,
            updated_by=self.context["request"].user,
        )
