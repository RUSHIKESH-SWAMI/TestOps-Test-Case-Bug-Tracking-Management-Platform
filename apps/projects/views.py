"""Views for projects and project member management."""
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import Role
from apps.accounts.permissions import IsProjectManager
from .models import Project, ProjectMember
from .permissions import IsProjectMember
from .serializers import ProjectMemberAddSerializer, ProjectMemberSerializer, ProjectSerializer


class ProjectViewSet(viewsets.ModelViewSet):
    """CRUD for projects and nested member assignment."""

    serializer_class = ProjectSerializer
    filterset_fields = ["status"]
    search_fields = ["name", "project_key", "description"]
    ordering_fields = ["id", "name", "created_at", "status"]

    def get_queryset(self):
        user = self.request.user
        base_qs = Project.objects.select_related("manager").prefetch_related("members")
        if user.role.code == Role.Code.ADMIN:
            return base_qs
        return base_qs.filter(Q(manager=user) | Q(members__user=user)).distinct()

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy", "remove_member"):
            return [IsAuthenticated(), IsProjectManager(), IsProjectMember()]
        if self.action == "members" and self.request.method == "POST":
            return [IsAuthenticated(), IsProjectManager(), IsProjectMember()]
        return [IsAuthenticated(), IsProjectMember()]

    def destroy(self, request, *args, **kwargs):
        project = self.get_object()
        project.status = Project.Status.ARCHIVED
        project.save(update_fields=["status", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get", "post"], url_path="members")
    def members(self, request, pk=None):
        project = self.get_object()
        if request.method == "GET":
            members = project.members.select_related("user", "user__role").all()
            return Response(ProjectMemberSerializer(members, many=True).data)

        serializer = ProjectMemberAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        member, created = ProjectMember.objects.get_or_create(project=project, user=user)
        return Response(
            ProjectMemberSerializer(member).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=["delete"], url_path=r"members/(?P<user_id>[^/.]+)")
    def remove_member(self, request, pk=None, user_id=None):
        project = self.get_object()
        if str(project.manager_id) == str(user_id):
            return Response(
                {"detail": "Cannot remove the project manager from project members."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        member = get_object_or_404(ProjectMember, project=project, user_id=user_id)
        member.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
