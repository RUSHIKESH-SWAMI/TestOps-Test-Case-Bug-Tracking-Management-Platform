"""Views for executions."""
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsQAEngineer
from apps.projects.models import Project
from apps.projects.permissions import IsProjectMember, get_project_for_member
from apps.testcases.models import TestCase
from .models import TestRun, TestRunCase
from .serializers import (
    TestRunCaseRecordSerializer,
    TestRunCaseSerializer,
    TestRunCreateSerializer,
    TestRunSerializer,
)
from .services import ExecutionService


class ProjectTestRunListCreateView(generics.ListCreateAPIView):
    """List or create test runs within a project."""

    filterset_fields = ["status", "release_version", "assigned_to"]
    search_fields = ["name", "release_version"]
    ordering_fields = ["id", "created_at", "status"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsQAEngineer()]
        return [IsAuthenticated()]

    def get_project(self) -> Project:
        return get_project_for_member(self.request.user, self.kwargs["project_id"])

    def get_queryset(self):
        project = self.get_project()
        return TestRun.objects.filter(project=project).select_related("assigned_to", "created_by", "test_suite")

    def get_serializer_class(self):
        if self.request.method == "POST":
            return TestRunCreateSerializer
        return TestRunSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if getattr(self, "swagger_fake_view", False):
            return context
        context["project"] = self.get_project()
        return context

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        test_run = serializer.save()
        return Response(TestRunSerializer(test_run).data, status=status.HTTP_201_CREATED)


class TestRunDetailView(generics.RetrieveUpdateAPIView):
    """Retrieve or update a test run."""

    queryset = TestRun.objects.select_related("project", "assigned_to", "created_by", "test_suite")
    serializer_class = TestRunSerializer

    def get_permissions(self):
        if self.request.method in ("PUT", "PATCH"):
            return [IsAuthenticated(), IsQAEngineer(), IsProjectMember()]
        return [IsAuthenticated(), IsProjectMember()]


class TestRunCasesListView(generics.ListAPIView):
    """List all test run cases within a test run."""

    serializer_class = TestRunCaseSerializer
    filterset_fields = ["status"]

    def get_queryset(self):
        test_run = get_object_or_404(TestRun.objects.select_related("project"), pk=self.kwargs["pk"])
        get_project_for_member(self.request.user, test_run.project_id)
        return TestRunCase.objects.filter(test_run=test_run).select_related("test_case", "executed_by", "test_run")


class TestRunCaseRecordView(generics.RetrieveUpdateAPIView):
    """Retrieve or record execution result for a single TestRunCase."""

    queryset = TestRunCase.objects.select_related("test_run", "test_run__project", "test_case", "executed_by")

    def get_permissions(self):
        if self.request.method in ("PUT", "PATCH"):
            return [IsAuthenticated(), IsQAEngineer()]
        return [IsAuthenticated()]

    def get_object(self):
        obj = super().get_object()
        get_project_for_member(self.request.user, obj.test_run.project_id)
        return obj

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return TestRunCaseRecordSerializer
        return TestRunCaseSerializer

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=kwargs.get("partial", False))
        serializer.is_valid(raise_exception=True)
        updated = ExecutionService.record_result(instance, serializer.validated_data, executed_by=request.user)
        return Response(TestRunCaseSerializer(updated).data)


class TestCaseHistoryView(generics.ListAPIView):
    """List historical execution records for a given test case."""

    serializer_class = TestRunCaseSerializer

    def get_queryset(self):
        test_case = get_object_or_404(TestCase.objects.select_related("project"), pk=self.kwargs["pk"])
        get_project_for_member(self.request.user, test_case.project_id)
        return (
            TestRunCase.objects.filter(test_case=test_case)
            .select_related("test_run", "test_case", "executed_by")
            .order_by("-test_run__created_at", "-id")
        )
