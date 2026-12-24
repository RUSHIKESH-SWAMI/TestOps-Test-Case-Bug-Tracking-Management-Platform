"""Aggregation services for TestOps dashboards and reports."""
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404

from apps.accounts.models import Role
from apps.defects.models import Bug
from apps.executions.models import TestRun, TestRunCase
from apps.executions.serializers import TestRunCaseSerializer, TestRunSerializer
from apps.executions.services import ExecutionService
from apps.projects.models import Project
from apps.projects.permissions import get_project_for_member
from apps.testcases.models import TestCase


class ReportService:
    """Computes real-time dashboard KPIs, run reports, and project progress."""

    @staticmethod
    def _accessible_projects(user, project_id: int | None = None):
        if project_id is not None:
            project = get_project_for_member(user, project_id)
            return Project.objects.filter(pk=project.pk)

        qs = Project.objects.all()
        if user.role.code != Role.Code.ADMIN:
            qs = qs.filter(Q(manager=user) | Q(members__user=user)).distinct()
        return qs

    @classmethod
    def get_dashboard_summary(
        cls, user, project_id: int | None = None, date_from: str | None = None, date_to: str | None = None
    ) -> dict:
        projects_qs = cls._accessible_projects(user, project_id=project_id)
        project_ids = list(projects_qs.values_list("id", flat=True))

        active_projects = projects_qs.filter(status=Project.Status.ACTIVE).count()
        total_test_cases = TestCase.objects.filter(project_id__in=project_ids, is_archived=False).count()

        run_cases_qs = TestRunCase.objects.filter(test_run__project_id__in=project_ids)
        if date_from:
            run_cases_qs = run_cases_qs.filter(test_run__created_at__date__gte=date_from)
        if date_to:
            run_cases_qs = run_cases_qs.filter(test_run__created_at__date__lte=date_to)

        exec_agg = run_cases_qs.aggregate(
            passed=Count("id", filter=Q(status=TestRunCase.Status.PASS)),
            failed=Count("id", filter=Q(status=TestRunCase.Status.FAIL)),
            blocked=Count("id", filter=Q(status=TestRunCase.Status.BLOCKED)),
            not_executed=Count("id", filter=Q(status=TestRunCase.Status.NOT_EXECUTED)),
        )

        bugs_qs = Bug.objects.filter(project_id__in=project_ids)
        closed_statuses = [Bug.Status.VERIFIED, Bug.Status.CLOSED]
        bug_agg = bugs_qs.aggregate(
            open_bugs=Count("id", filter=~Q(status__in=closed_statuses)),
            closed_bugs=Count("id", filter=Q(status__in=closed_statuses)),
        )

        severity_counts = {sev.value: 0 for sev in Bug.Severity}
        for row in (
            bugs_qs.filter(~Q(status__in=closed_statuses))
            .values("severity")
            .annotate(count=Count("id"))
        ):
            severity_counts[row["severity"]] = row["count"]

        return {
            "active_projects": active_projects,
            "total_test_cases": total_test_cases,
            "passed_tests": exec_agg["passed"] or 0,
            "failed_tests": exec_agg["failed"] or 0,
            "blocked_tests": exec_agg["blocked"] or 0,
            "not_executed_tests": exec_agg["not_executed"] or 0,
            "open_bugs": bug_agg["open_bugs"] or 0,
            "closed_bugs": bug_agg["closed_bugs"] or 0,
            "bug_severity_distribution": severity_counts,
        }

    @staticmethod
    def get_test_run_report(user, test_run_id: int, status_filter: str | None = None) -> dict:
        test_run = get_object_or_404(
            TestRun.objects.select_related("project", "assigned_to", "created_by", "test_suite"),
            pk=test_run_id,
        )
        get_project_for_member(user, test_run.project_id)

        cases_qs = TestRunCase.objects.filter(test_run=test_run).select_related(
            "test_case", "executed_by", "test_run"
        )
        if status_filter:
            cases_qs = cases_qs.filter(status=status_filter.upper())

        return {
            "test_run": TestRunSerializer(test_run).data,
            "stats": ExecutionService.get_run_statistics(test_run.id),
            "cases": TestRunCaseSerializer(cases_qs, many=True).data,
        }

    @staticmethod
    def get_project_progress(user, project_id: int) -> dict:
        project = get_project_for_member(user, project_id)
        total_cases = TestCase.objects.filter(project=project, is_archived=False).count()
        total_runs = TestRun.objects.filter(project=project).count()

        exec_agg = TestRunCase.objects.filter(test_run__project=project).aggregate(
            total=Count("id"),
            passed=Count("id", filter=Q(status=TestRunCase.Status.PASS)),
            failed=Count("id", filter=Q(status=TestRunCase.Status.FAIL)),
            blocked=Count("id", filter=Q(status=TestRunCase.Status.BLOCKED)),
        )
        closed_statuses = [Bug.Status.VERIFIED, Bug.Status.CLOSED]
        bug_agg = Bug.objects.filter(project=project).aggregate(
            open_bugs=Count("id", filter=~Q(status__in=closed_statuses)),
            closed_bugs=Count("id", filter=Q(status__in=closed_statuses)),
        )

        return {
            "project_id": project.id,
            "project_key": project.project_key,
            "name": project.name,
            "status": project.status,
            "total_test_cases": total_cases,
            "total_test_runs": total_runs,
            "executions": {
                "total": exec_agg["total"] or 0,
                "passed": exec_agg["passed"] or 0,
                "failed": exec_agg["failed"] or 0,
                "blocked": exec_agg["blocked"] or 0,
            },
            "bugs": {
                "open": bug_agg["open_bugs"] or 0,
                "closed": bug_agg["closed_bugs"] or 0,
            },
        }
