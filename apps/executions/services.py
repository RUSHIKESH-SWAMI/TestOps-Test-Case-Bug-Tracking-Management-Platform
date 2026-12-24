"""Business logic services for test executions."""
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.projects.models import Project
from apps.testcases.models import TestCase
from apps.testsuites.models import TestSuite
from .models import TestRun, TestRunCase


class ExecutionService:
    """Create test runs, record results, and calculate execution statistics."""

    @staticmethod
    @transaction.atomic
    def create_test_run(project: Project, validated_data: dict, created_by) -> TestRun:
        suite_id = validated_data.pop("suite_id", None)
        test_case_ids = validated_data.pop("test_case_ids", [])

        suite = None
        cases_qs = TestCase.objects.none()
        if suite_id is not None:
            suite = TestSuite.objects.filter(pk=suite_id, project=project).first()
            if suite is None:
                raise ValidationError({"suite_id": "Test suite not found in this project."})
            cases_qs = TestCase.objects.filter(
                suite_memberships__test_suite=suite, is_archived=False
            )

        if test_case_ids:
            explicit_qs = TestCase.objects.filter(
                project=project, id__in=test_case_ids, is_archived=False
            )
            cases_qs = (cases_qs | explicit_qs).distinct()

        test_cases = list(cases_qs.order_by("id"))
        if not test_cases:
            raise ValidationError("At least one active test case or non-empty suite is required.")

        test_run = TestRun.objects.create(
            project=project,
            test_suite=suite,
            created_by=created_by,
            **validated_data,
        )

        TestRunCase.objects.bulk_create(
            [
                TestRunCase(
                    test_run=test_run,
                    test_case=tc,
                    test_case_title_snapshot=tc.title,
                    expected_result_snapshot=tc.expected_result,
                )
                for tc in test_cases
            ]
        )
        return test_run

    @staticmethod
    @transaction.atomic
    def record_result(run_case: TestRunCase, validated_data: dict, executed_by) -> TestRunCase:
        for attr, value in validated_data.items():
            setattr(run_case, attr, value)
        run_case.executed_by = executed_by
        run_case.executed_at = timezone.now()
        run_case.save()

        run = run_case.test_run
        now = timezone.now()
        if run.status == TestRun.Status.PLANNED:
            run.status = TestRun.Status.IN_PROGRESS
            run.started_at = run.started_at or now
        if not run.run_cases.filter(status=TestRunCase.Status.NOT_EXECUTED).exists():
            run.status = TestRun.Status.COMPLETED
            run.completed_at = now
        run.save(update_fields=["status", "started_at", "completed_at"])
        return run_case

    @staticmethod
    def get_run_statistics(test_run_id: int) -> dict:
        agg = TestRunCase.objects.filter(test_run_id=test_run_id).aggregate(
            total=Count("id"),
            passed=Count("id", filter=Q(status=TestRunCase.Status.PASS)),
            failed=Count("id", filter=Q(status=TestRunCase.Status.FAIL)),
            blocked=Count("id", filter=Q(status=TestRunCase.Status.BLOCKED)),
            not_executed=Count("id", filter=Q(status=TestRunCase.Status.NOT_EXECUTED)),
        )
        total = agg["total"] or 0
        passed = agg["passed"] or 0
        pass_rate = round((passed / total) * 100, 2) if total > 0 else 0.0
        return {
            "total": total,
            "passed": passed,
            "failed": agg["failed"] or 0,
            "blocked": agg["blocked"] or 0,
            "not_executed": agg["not_executed"] or 0,
            "pass_rate": pass_rate,
        }
