"""Business logic services for testcases."""
from django.db import transaction

from apps.projects.models import Project
from apps.projects.services import ProjectCounterService
from .models import TestCase, TestStep


class TestCaseService:
    """Atomic creation and step-replacement updates for TestCase."""

    @staticmethod
    @transaction.atomic
    def create_test_case(project: Project, validated_data: dict, created_by) -> TestCase:
        steps_data = validated_data.pop("steps", [])
        code = ProjectCounterService.next_test_case_code(project.id)
        test_case = TestCase.objects.create(
            project=project,
            test_case_code=code,
            created_by=created_by,
            **validated_data,
        )
        if steps_data:
            TestStep.objects.bulk_create(
                [TestStep(test_case=test_case, **step) for step in steps_data]
            )
        return test_case

    @staticmethod
    @transaction.atomic
    def update_test_case(instance: TestCase, validated_data: dict, updated_by) -> TestCase:
        steps_data = validated_data.pop("steps", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.updated_by = updated_by
        instance.save()

        if steps_data is not None:
            instance.steps.all().delete()
            if steps_data:
                TestStep.objects.bulk_create(
                    [TestStep(test_case=instance, **step) for step in steps_data]
                )
        return instance
