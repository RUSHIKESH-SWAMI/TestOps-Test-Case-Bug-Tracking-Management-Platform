"""Views for testcases."""
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsQAEngineer
from apps.projects.models import Project
from apps.projects.permissions import IsProjectMember, get_project_for_member
from .filters import TestCaseFilter
from .models import TestCase
from .serializers import TestCaseSerializer


class ProjectTestCaseListCreateView(generics.ListCreateAPIView):
    """List or create test cases within a project."""

    serializer_class = TestCaseSerializer
    filterset_class = TestCaseFilter
    search_fields = ["test_case_code", "title", "module"]
    ordering_fields = ["id", "test_case_code", "priority", "created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsQAEngineer()]
        return [IsAuthenticated()]

    def get_project(self) -> Project:
        return get_project_for_member(self.request.user, self.kwargs["project_id"])

    def get_queryset(self):
        project = self.get_project()
        return (
            TestCase.objects.filter(project=project)
            .select_related("created_by", "updated_by")
            .prefetch_related("steps")
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if getattr(self, "swagger_fake_view", False):
            return context
        context["project"] = self.get_project()
        return context


class TestCaseDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or soft-archive a test case."""

    queryset = TestCase.objects.select_related("project", "created_by", "updated_by").prefetch_related("steps")
    serializer_class = TestCaseSerializer

    def get_permissions(self):
        if self.request.method in ("PUT", "PATCH", "DELETE"):
            return [IsAuthenticated(), IsQAEngineer(), IsProjectMember()]
        return [IsAuthenticated(), IsProjectMember()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.is_archived = True
        instance.updated_by = request.user
        instance.save(update_fields=["is_archived", "updated_by", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)
