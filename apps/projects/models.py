"""Models for projects (Project and ProjectMember)."""
from django.conf import settings
from django.core.validators import RegexValidator
from django.db import models
from django.db.models import F, Q


class Project(models.Model):
    """Software project containing test cases, suites, runs, and bugs."""

    class Status(models.TextChoices):
        PLANNED = "PLANNED", "Planned"
        ACTIVE = "ACTIVE", "Active"
        ON_HOLD = "ON_HOLD", "On Hold"
        COMPLETED = "COMPLETED", "Completed"
        ARCHIVED = "ARCHIVED", "Archived"

    name = models.CharField(max_length=150)
    project_key = models.CharField(
        max_length=15,
        unique=True,
        validators=[
            RegexValidator(
                regex=r"^[A-Z][A-Z0-9]{1,14}$",
                message="Project key must be 2-15 uppercase alphanumeric characters starting with a letter.",
            )
        ],
    )
    description = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    manager = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.RESTRICT,
        related_name="managed_projects",
    )
    last_tc_seq = models.PositiveIntegerField(default=0)
    last_bug_seq = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "projects"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_date__isnull=True) | Q(start_date__isnull=True) | Q(end_date__gte=F("start_date")),
                name="chk_project_dates",
            ),
        ]

    def __str__(self) -> str:
        return f"[{self.project_key}] {self.name}"


class ProjectMember(models.Model):
    """Many-to-many membership linking users to projects."""

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="members",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="project_memberships",
    )
    assigned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "project_members"
        constraints = [
            models.UniqueConstraint(fields=["project", "user"], name="uq_project_member"),
        ]
        indexes = [
            models.Index(fields=["user"], name="idx_project_members_user"),
        ]

    def __str__(self) -> str:
        return f"{self.project.project_key} -> {self.user.email}"
