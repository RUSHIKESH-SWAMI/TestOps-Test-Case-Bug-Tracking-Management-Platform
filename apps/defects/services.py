"""Business logic services for defect lifecycle management."""
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.accounts.models import Role
from apps.executions.models import TestRunCase
from apps.projects.models import Project
from apps.projects.services import ProjectCounterService
from .models import Bug, BugHistory, BugTestRunCase


ALLOWED_TRANSITIONS = {
    Bug.Status.OPEN: {Bug.Status.ASSIGNED, Bug.Status.IN_PROGRESS},
    Bug.Status.ASSIGNED: {Bug.Status.IN_PROGRESS},
    Bug.Status.IN_PROGRESS: {Bug.Status.RESOLVED},
    Bug.Status.RESOLVED: {Bug.Status.READY_FOR_QA},
    Bug.Status.READY_FOR_QA: {Bug.Status.VERIFIED, Bug.Status.REOPENED},
    Bug.Status.REOPENED: {Bug.Status.IN_PROGRESS, Bug.Status.ASSIGNED},
    Bug.Status.VERIFIED: {Bug.Status.CLOSED, Bug.Status.REOPENED},
    Bug.Status.CLOSED: {Bug.Status.REOPENED},
}

ROLE_TRANSITION_PERMISSIONS = {
    Role.Code.DEVELOPER: {Bug.Status.IN_PROGRESS, Bug.Status.RESOLVED, Bug.Status.READY_FOR_QA},
    Role.Code.QA_ENGINEER: {Bug.Status.VERIFIED, Bug.Status.CLOSED, Bug.Status.REOPENED},
    Role.Code.PROJECT_MANAGER: {Bug.Status.ASSIGNED, Bug.Status.CLOSED, Bug.Status.REOPENED},
    Role.Code.ADMIN: {s.value for s in Bug.Status},
}


class BugLifecycleService:
    """Handles bug creation, execution linking, and validated state transitions."""

    @staticmethod
    @transaction.atomic
    def create_bug(project: Project, validated_data: dict, reported_by) -> Bug:
        run_case_ids = validated_data.pop("test_run_case_ids", [])
        bug_code = ProjectCounterService.next_bug_code(project.id)
        initial_status = Bug.Status.ASSIGNED if validated_data.get("assigned_to") else Bug.Status.OPEN

        bug = Bug.objects.create(
            project=project,
            bug_code=bug_code,
            reported_by=reported_by,
            status=initial_status,
            **validated_data,
        )

        if run_case_ids:
            valid_run_cases = TestRunCase.objects.filter(
                id__in=run_case_ids, test_run__project=project
            )
            BugTestRunCase.objects.bulk_create(
                [BugTestRunCase(bug=bug, test_run_case=rc) for rc in valid_run_cases]
            )

        BugHistory.objects.create(
            bug=bug,
            changed_by=reported_by,
            field_name="status",
            old_value="",
            new_value=initial_status,
            note="Bug reported",
        )
        return bug

    @staticmethod
    @transaction.atomic
    def transition_status(bug: Bug, target_status: str, user, note: str = "") -> Bug:
        allowed_targets = ALLOWED_TRANSITIONS.get(bug.status, set())
        if target_status not in allowed_targets:
            raise ValidationError(
                {"target_status": f"Cannot transition bug from {bug.status} to {target_status}."}
            )

        role_targets = ROLE_TRANSITION_PERMISSIONS.get(user.role.code, set())
        if target_status not in role_targets:
            raise PermissionDenied(
                f"Role {user.role.code} is not permitted to transition a bug to {target_status}."
            )

        old_status = bug.status
        bug.status = target_status
        now = timezone.now()
        if target_status == Bug.Status.RESOLVED:
            bug.resolved_at = now
        elif target_status == Bug.Status.CLOSED:
            bug.closed_at = now
        elif target_status == Bug.Status.REOPENED:
            bug.resolved_at = None
            bug.closed_at = None
        bug.save()

        BugHistory.objects.create(
            bug=bug,
            changed_by=user,
            field_name="status",
            old_value=old_status,
            new_value=target_status,
            note=note,
        )
        return bug
