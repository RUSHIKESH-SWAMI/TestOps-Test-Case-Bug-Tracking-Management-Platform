"""Views for testsuites."""
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import IsQAEngineer
from apps.projects.models import Project, ProjectMember
from apps.projects.permissions import IsProjectMember
from apps.testcases.models import TestCase
from .models import SuiteTestCase, TestSuite
from .serializers import SuiteCasesActionSerializer, TestSuiteSerializer


def _ensure_project_member(user, project: Project) -> None:
    if user.role.code == Role.Code.ADMIN:
        return
    is_member = (
        project.manager_id == user.pk
        or ProjectMember.objects.filter(project=project, user=user).exists()
    )
    if not is_member:
        raise PermissionDenied("You are not a member of this project.")


class ProjectTestSuiteListCreateView(generics.ListCreateAPIView):
    """List or create test suites within a project."""

    serializer_class = TestSuiteSerializer
    search_fields = ["name", "module", "description"]
    ordering_fields = ["id", "name", "created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsQAEngineer()]
        return [IsAuthenticated()]

    def get_project(self) -> Project:
        project = get_object_or_404(Project, pk=self.kwargs["project_id"])
        _ensure_project_member(self.request.user, project)
        return project

    def get_queryset(self):
        project = self.get_project()
        return (
            TestSuite.objects.filter(project=project)
            .select_related("created_by")
            .prefetch_related("suite_cases__test_case")
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if getattr(self, "swagger_fake_view", False):
            return context
        context["project"] = self.get_project()
        return context


class TestSuiteDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a test suite."""

    queryset = TestSuite.objects.select_related("project", "created_by").prefetch_related("suite_cases__test_case")
    serializer_class = TestSuiteSerializer

    def get_permissions(self):
        if self.request.method in ("PUT", "PATCH", "DELETE"):
            return [IsAuthenticated(), IsQAEngineer(), IsProjectMember()]
        return [IsAuthenticated(), IsProjectMember()]


class TestSuiteCasesView(APIView):
    """Add or remove test cases in a test suite."""

    permission_classes = [IsAuthenticated, IsQAEngineer, IsProjectMember]

    def _get_suite(self, request, pk: int) -> TestSuite:
        suite = get_object_or_404(TestSuite.objects.select_related("project"), pk=pk)
        self.check_object_permissions(request, suite)
        return suite

    def post(self, request, pk: int):
        suite = self._get_suite(request, pk)
        serializer = SuiteCasesActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        valid_cases = TestCase.objects.filter(
            project=suite.project,
            id__in=serializer.validated_data["test_case_ids"],
            is_archived=False,
        )
        for tc in valid_cases:
            SuiteTestCase.objects.get_or_create(test_suite=suite, test_case=tc)

        suite.refresh_from_db()
        return Response(TestSuiteSerializer(suite).data, status=status.HTTP_200_OK)

    def delete(self, request, pk: int):
        suite = self._get_suite(request, pk)
        serializer = SuiteCasesActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        SuiteTestCase.objects.filter(
            test_suite=suite,
            test_case_id__in=serializer.validated_data["test_case_ids"],
        ).delete()

        suite.refresh_from_db()
        return Response(TestSuiteSerializer(suite).data, status=status.HTTP_200_OK)
