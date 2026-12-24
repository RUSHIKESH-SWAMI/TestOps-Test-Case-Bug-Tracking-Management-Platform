"""Models for testsuites (TestSuite and SuiteTestCase)."""
from django.conf import settings
from django.db import models

from apps.projects.models import Project
from apps.testcases.models import TestCase


class TestSuite(models.Model):
    """Logical grouping of reusable test cases within a project."""

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="test_suites")
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, default="")
    module = models.CharField(max_length=100, blank=True, default="")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.RESTRICT, related_name="created_test_suites"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "test_suites"
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["project", "name"], name="uq_suite_name_per_project"),
        ]

    def __str__(self) -> str:
        return f"[{self.project.project_key}] {self.name}"


class SuiteTestCase(models.Model):
    """Many-to-many association between TestSuite and TestCase."""

    test_suite = models.ForeignKey(TestSuite, on_delete=models.CASCADE, related_name="suite_cases")
    test_case = models.ForeignKey(TestCase, on_delete=models.CASCADE, related_name="suite_memberships")
    sort_order = models.PositiveIntegerField(default=0)
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "suite_test_cases"
        ordering = ["sort_order", "id"]
        constraints = [
            models.UniqueConstraint(fields=["test_suite", "test_case"], name="uq_suite_test_case"),
        ]

    def __str__(self) -> str:
        return f"{self.test_suite.name} -> {self.test_case.test_case_code}"
