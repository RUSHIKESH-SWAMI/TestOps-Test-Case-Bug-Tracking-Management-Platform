"""Role-based access control (RBAC) permission classes."""
from rest_framework.permissions import BasePermission

from .models import Role


def _has_role(user, allowed_codes: tuple[str, ...]) -> bool:
    return bool(
        user
        and user.is_authenticated
        and getattr(user, "role", None) is not None
        and user.role.code in allowed_codes
    )


class IsAdmin(BasePermission):
    """Allow access only to Administrators."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request.user, (Role.Code.ADMIN,))


class IsProjectManager(BasePermission):
    """Allow access to Administrators and Project Managers."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request.user, (Role.Code.ADMIN, Role.Code.PROJECT_MANAGER))


class IsQAEngineer(BasePermission):
    """Allow access to Administrators and QA Engineers."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request.user, (Role.Code.ADMIN, Role.Code.QA_ENGINEER))


class IsDeveloper(BasePermission):
    """Allow access to Administrators and Developers."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request.user, (Role.Code.ADMIN, Role.Code.DEVELOPER))


class IsSelfOrAdmin(BasePermission):
    """Allow users to access their own profile or Admins to access any user."""

    def has_object_permission(self, request, view, obj) -> bool:
        if _has_role(request.user, (Role.Code.ADMIN,)):
            return True
        return obj.pk == request.user.pk
