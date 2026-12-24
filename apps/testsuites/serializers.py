"""Serializers for testsuites."""
from rest_framework import serializers

from .models import SuiteTestCase, TestSuite


class SuiteTestCaseItemSerializer(serializers.ModelSerializer):
    test_case_id = serializers.IntegerField(source="test_case.id", read_only=True)
    test_case_code = serializers.CharField(source="test_case.test_case_code", read_only=True)
    title = serializers.CharField(source="test_case.title", read_only=True)
    module = serializers.CharField(source="test_case.module", read_only=True)
    priority = serializers.CharField(source="test_case.priority", read_only=True)

    class Meta:
        model = SuiteTestCase
        fields = ["id", "test_case_id", "test_case_code", "title", "module", "priority", "sort_order"]


class TestSuiteSerializer(serializers.ModelSerializer):
    test_case_count = serializers.IntegerField(source="suite_cases.count", read_only=True)
    cases = SuiteTestCaseItemSerializer(source="suite_cases", many=True, read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True)

    class Meta:
        model = TestSuite
        fields = [
            "id",
            "project",
            "name",
            "description",
            "module",
            "test_case_count",
            "cases",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "project", "created_by", "created_at", "updated_at"]

    def create(self, validated_data):
        return TestSuite.objects.create(
            project=self.context["project"],
            created_by=self.context["request"].user,
            **validated_data,
        )


class SuiteCasesActionSerializer(serializers.Serializer):
    test_case_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )
