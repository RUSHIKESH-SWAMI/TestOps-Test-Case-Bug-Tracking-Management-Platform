"""Project-level permissions."""
from rest_framework.permissions import BasePermission

from apps.accounts.models import Role
from .models import Project, ProjectMember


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
