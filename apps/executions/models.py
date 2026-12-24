"""Models for executions (TestRun and TestRunCase)."""
from django.conf import settings
from django.db import models

from apps.projects.models import Project
from apps.testcases.models import TestCase
from apps.testsuites.models import TestSuite


class TestRun(models.Model):
    """A test execution session for a project."""

    class Status(models.TextChoices):
        PLANNED = "PLANNED", "Planned"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="test_runs")
    test_suite = models.ForeignKey(
        TestSuite, on_delete=models.SET_NULL, null=True, blank=True, related_name="test_runs"
    )
    name = models.CharField(max_length=150)
    release_version = models.CharField(max_length=50, blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PLANNED)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_test_runs"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.RESTRICT, related_name="created_test_runs"
    )
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "test_runs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["project", "status"], name="idx_test_runs_project_status"),
        ]

    def __str__(self) -> str:
        return f"[{self.project.project_key}] {self.name}"


class TestRunCase(models.Model):
    """Immutable historical execution record for a single test case within a TestRun."""

    class Status(models.TextChoices):
        NOT_EXECUTED = "NOT_EXECUTED", "Not Executed"
        PASS = "PASS", "Pass"
        FAIL = "FAIL", "Fail"
        BLOCKED = "BLOCKED", "Blocked"

    test_run = models.ForeignKey(TestRun, on_delete=models.CASCADE, related_name="run_cases")
    test_case = models.ForeignKey(TestCase, on_delete=models.RESTRICT, related_name="execution_records")
    test_case_title_snapshot = models.CharField(max_length=255)
    expected_result_snapshot = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NOT_EXECUTED)
    actual_result = models.TextField(blank=True, default="")
    comment = models.TextField(blank=True, default="")
    executed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="executed_cases"
    )
    executed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "test_run_cases"
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["test_run", "test_case"], name="uq_run_case"),
        ]
        indexes = [
            models.Index(fields=["test_run", "status"], name="idx_run_cases_run_status"),
            models.Index(fields=["test_case", "-executed_at"], name="idx_run_cases_case_history"),
        ]

    def __str__(self) -> str:
        return f"{self.test_run.name} -> {self.test_case.test_case_code} ({self.status})"
