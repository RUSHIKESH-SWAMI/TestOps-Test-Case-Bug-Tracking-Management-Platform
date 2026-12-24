"""Project-level permissions and membership helpers."""
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from apps.accounts.models import Role
from .models import Project, ProjectMember


def get_project_for_member(user, project_id: int) -> Project:
    """Fetch a project and enforce that the user is an Admin, manager, or member."""
    project = get_object_or_404(Project, pk=project_id)
    if user.role.code == Role.Code.ADMIN:
        return project
    is_member = (
        project.manager_id == user.pk
        or ProjectMember.objects.filter(project=project, user=user).exists()
    )
    if not is_member:
        raise PermissionDenied("You are not a member of this project.")
    return project


class IsProjectMember(BasePermission):
    """Allow Admins or users assigned to the project."""

    def has_object_permission(self, request, view, obj) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.role.code == Role.Code.ADMIN:
            return True

        project = obj if isinstance(obj, Project) else getattr(obj, "project", None)
        if project is None:
            return False
        return (
            project.manager_id == user.pk
            or ProjectMember.objects.filter(project=project, user=user).exists()
        )
