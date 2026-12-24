"""Views for defects (bugs, transitions, comments, history, attachments)."""
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsQAEngineer
from apps.executions.models import TestRunCase
from apps.projects.models import Project
from apps.projects.permissions import IsProjectMember, get_project_for_member
from .filters import BugFilter
from .models import Attachment, Bug, BugComment, BugHistory
from .serializers import (
    AttachmentSerializer,
    BugCommentSerializer,
    BugHistorySerializer,
    BugSerializer,
    BugTransitionSerializer,
)
from .services import BugLifecycleService


class ProjectBugListCreateView(generics.ListCreateAPIView):
    """List or report bugs within a project."""

    serializer_class = BugSerializer
    filterset_class = BugFilter
    search_fields = ["bug_code", "title", "description"]
    ordering_fields = ["id", "bug_code", "severity", "priority", "status", "created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsQAEngineer()]
        return [IsAuthenticated()]

    def get_project(self) -> Project:
        return get_project_for_member(self.request.user, self.kwargs["project_id"])

    def get_queryset(self):
        project = self.get_project()
        return (
            Bug.objects.filter(project=project)
            .select_related("reported_by", "assigned_to")
            .prefetch_related("linked_executions")
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if getattr(self, "swagger_fake_view", False):
            return context
        context["project"] = self.get_project()
        return context


class BugDetailView(generics.RetrieveUpdateAPIView):
    """Retrieve or update bug metadata."""

    queryset = Bug.objects.select_related("project", "reported_by", "assigned_to").prefetch_related("linked_executions")
    serializer_class = BugSerializer
    permission_classes = [IsAuthenticated, IsProjectMember]


class BugTransitionView(APIView):
    """Transition bug status via the validated lifecycle state machine."""

    permission_classes = [IsAuthenticated, IsProjectMember]

    def post(self, request, pk: int):
        bug = get_object_or_404(Bug.objects.select_related("project"), pk=pk)
        self.check_object_permissions(request, bug)

        serializer = BugTransitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated_bug = BugLifecycleService.transition_status(
            bug=bug,
            target_status=serializer.validated_data["target_status"],
            user=request.user,
            note=serializer.validated_data["note"],
        )
        return Response(BugSerializer(updated_bug).data, status=status.HTTP_200_OK)


class BugCommentListCreateView(generics.ListCreateAPIView):
    """List or add comments on a bug."""

    serializer_class = BugCommentSerializer
    permission_classes = [IsAuthenticated]

    def get_bug(self) -> Bug:
        bug = get_object_or_404(Bug.objects.select_related("project"), pk=self.kwargs["pk"])
        get_project_for_member(self.request.user, bug.project_id)
        return bug

    def get_queryset(self):
        bug = self.get_bug()
        return BugComment.objects.filter(bug=bug).select_related("author")

    def perform_create(self, serializer):
        bug = self.get_bug()
        serializer.save(bug=bug, author=self.request.user)


class BugHistoryListView(generics.ListAPIView):
    """List immutable audit history for a bug."""

    serializer_class = BugHistorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        bug = get_object_or_404(Bug.objects.select_related("project"), pk=self.kwargs["pk"])
        get_project_for_member(self.request.user, bug.project_id)
        return BugHistory.objects.filter(bug=bug).select_related("changed_by")


MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def _create_attachment(request, **parent_kwargs):
    uploaded = request.FILES.get("file")
    if not uploaded:
        return Response({"file": "A file is required."}, status=status.HTTP_400_BAD_REQUEST)
    if uploaded.size > MAX_ATTACHMENT_SIZE_BYTES:
        return Response(
            {"file": "Attachment size exceeds the 10 MB limit."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    attachment = Attachment.objects.create(
        file=uploaded,
        original_name=uploaded.name,
        mime_type=getattr(uploaded, "content_type", "") or "application/octet-stream",
        file_size_bytes=uploaded.size,
        uploaded_by=request.user,
        **parent_kwargs,
    )
    return Response(AttachmentSerializer(attachment).data, status=status.HTTP_201_CREATED)


class BugAttachmentCreateView(APIView):
    """Upload an attachment to a bug."""

    parser_classes = [MultiPartParser, FormParser]
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        bug = get_object_or_404(Bug.objects.select_related("project"), pk=pk)
        get_project_for_member(request.user, bug.project_id)
        return _create_attachment(request, bug=bug)


class TestRunCaseAttachmentCreateView(APIView):
    """Upload an execution screenshot/log to a TestRunCase."""

    parser_classes = [MultiPartParser, FormParser]
    permission_classes = [IsAuthenticated, IsQAEngineer]

    def post(self, request, pk: int):
        run_case = get_object_or_404(TestRunCase.objects.select_related("test_run__project"), pk=pk)
        get_project_for_member(request.user, run_case.test_run.project_id)
        return _create_attachment(request, test_run_case=run_case)
