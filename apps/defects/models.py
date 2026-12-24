"""Models for defects (Bug, BugTestRunCase, BugComment, BugHistory, Attachment)."""
from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.executions.models import TestRunCase
from apps.projects.models import Project


class Bug(models.Model):
    """Defect/bug tracked within a project."""

    class Severity(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        CRITICAL = "CRITICAL", "Critical"

    class Priority(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        URGENT = "URGENT", "Urgent"

    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        ASSIGNED = "ASSIGNED", "Assigned"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        RESOLVED = "RESOLVED", "Resolved"
        READY_FOR_QA = "READY_FOR_QA", "Ready for QA"
        VERIFIED = "VERIFIED", "Verified"
        CLOSED = "CLOSED", "Closed"
        REOPENED = "REOPENED", "Reopened"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="bugs")
    bug_code = models.CharField(max_length=30, unique=True)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    steps_to_reproduce = models.TextField()
    expected_behavior = models.TextField()
    actual_behavior = models.TextField()
    environment = models.CharField(max_length=100, blank=True, default="")
    severity = models.CharField(max_length=20, choices=Severity.choices, default=Severity.MEDIUM)
    priority = models.CharField(max_length=20, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    reported_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.RESTRICT, related_name="reported_bugs"
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_bugs"
    )
    resolved_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "bugs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["project", "status", "severity"], name="idx_bugs_proj_status_sev"),
            models.Index(
                fields=["assigned_to", "status"],
                name="idx_bugs_assigned_open",
                condition=~Q(status__in=["VERIFIED", "CLOSED"]),
            ),
        ]

    def __str__(self) -> str:
        return f"{self.bug_code}: {self.title}"


class BugTestRunCase(models.Model):
    """Links a Bug to one or more failed TestRunCase execution records."""

    bug = models.ForeignKey(Bug, on_delete=models.CASCADE, related_name="linked_executions")
    test_run_case = models.ForeignKey(TestRunCase, on_delete=models.CASCADE, related_name="linked_bugs")
    linked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "bug_test_run_cases"
        constraints = [
            models.UniqueConstraint(fields=["bug", "test_run_case"], name="uq_bug_run_case"),
        ]


class BugComment(models.Model):
    """Discussion comment on a Bug."""

    bug = models.ForeignKey(Bug, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.RESTRICT, related_name="bug_comments")
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "bug_comments"
        ordering = ["created_at"]


class BugHistory(models.Model):
    """Immutable audit log for Bug status and field changes."""

    bug = models.ForeignKey(Bug, on_delete=models.CASCADE, related_name="history")
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.RESTRICT, related_name="bug_changes")
    field_name = models.CharField(max_length=50)
    old_value = models.CharField(max_length=255, blank=True, default="")
    new_value = models.CharField(max_length=255, blank=True, default="")
    note = models.TextField(blank=True, default="")
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "bug_history"
        ordering = ["-changed_at", "-id"]


class Attachment(models.Model):
    """Uploaded screenshot/log attached to either a Bug or a TestRunCase."""

    bug = models.ForeignKey(Bug, on_delete=models.CASCADE, null=True, blank=True, related_name="attachments")
    test_run_case = models.ForeignKey(
        TestRunCase, on_delete=models.CASCADE, null=True, blank=True, related_name="attachments"
    )
    file = models.FileField(upload_to="attachments/%Y/%m/")
    original_name = models.CharField(max_length=255)
    mime_type = models.CharField(max_length=100, blank=True, default="application/octet-stream")
    file_size_bytes = models.BigIntegerField()
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.RESTRICT, related_name="uploads")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "attachments"
        constraints = [
            models.CheckConstraint(
                condition=(
                    (Q(bug__isnull=False) & Q(test_run_case__isnull=True))
                    | (Q(bug__isnull=True) & Q(test_run_case__isnull=False))
                ),
                name="chk_attachment_parent",
            ),
        ]
