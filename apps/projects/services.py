"""Business logic services for projects."""
from django.db import transaction

from .models import Project, ProjectMember


class ProjectCounterService:
    """Thread-safe, atomic business ID sequence generator per project."""

    @staticmethod
    @transaction.atomic
    def next_test_case_code(project_id: int) -> str:
        project = Project.objects.select_for_update().get(pk=project_id)
        project.last_tc_seq += 1
        project.save(update_fields=["last_tc_seq"])
        return f"TC-{project.project_key}-{project.last_tc_seq:03d}"

    @staticmethod
    @transaction.atomic
    def next_bug_code(project_id: int) -> str:
        project = Project.objects.select_for_update().get(pk=project_id)
        project.last_bug_seq += 1
        project.save(update_fields=["last_bug_seq"])
        return f"BUG-{project.project_key}-{project.last_bug_seq:03d}"


class ProjectService:
    """Project creation and membership helpers."""

    @staticmethod
    @transaction.atomic
    def create_project(validated_data: dict, created_by) -> Project:
        manager = validated_data.get("manager") or created_by
        validated_data["manager"] = manager
        project = Project.objects.create(**validated_data)

        ProjectMember.objects.get_or_create(project=project, user=manager)
        if created_by and created_by.pk != manager.pk:
            ProjectMember.objects.get_or_create(project=project, user=created_by)

        return project
