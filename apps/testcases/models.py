"""Models for testcases (TestCase and TestStep)."""
from django.conf import settings
from django.db import models

from apps.projects.models import Project


class TestCase(models.Model):
    """Reusable test case belonging to a project."""

    class Priority(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        CRITICAL = "CRITICAL", "Critical"

    class TestType(models.TextChoices):
        FUNCTIONAL = "FUNCTIONAL", "Functional"
        REGRESSION = "REGRESSION", "Regression"
        SMOKE = "SMOKE", "Smoke"
        INTEGRATION = "INTEGRATION", "Integration"
        SECURITY = "SECURITY", "Security"
        PERFORMANCE = "PERFORMANCE", "Performance"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="test_cases")
    test_case_code = models.CharField(max_length=30, unique=True)
    title = models.CharField(max_length=255)
    module = models.CharField(max_length=100)
    priority = models.CharField(max_length=20, choices=Priority.choices, default=Priority.MEDIUM)
    test_type = models.CharField(max_length=30, choices=TestType.choices, default=TestType.FUNCTIONAL)
    preconditions = models.TextField(blank=True, default="")
    expected_result = models.TextField()
    is_archived = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.RESTRICT, related_name="created_test_cases"
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="updated_test_cases"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "test_cases"
        ordering = ["id"]
        indexes = [
            models.Index(fields=["project", "is_archived", "module"], name="idx_tc_project_active_mod"),
        ]

    def __str__(self) -> str:
        return f"{self.test_case_code}: {self.title}"


class TestStep(models.Model):
    """Ordered execution step within a TestCase."""

    test_case = models.ForeignKey(TestCase, on_delete=models.CASCADE, related_name="steps")
    step_number = models.PositiveIntegerField()
    action = models.TextField()
    expected_result = models.TextField(blank=True, default="")

    class Meta:
        db_table = "test_steps"
        ordering = ["step_number"]
        constraints = [
            models.UniqueConstraint(fields=["test_case", "step_number"], name="uq_test_case_step_num"),
        ]

    def __str__(self) -> str:
        return f"{self.test_case.test_case_code} Step {self.step_number}"
