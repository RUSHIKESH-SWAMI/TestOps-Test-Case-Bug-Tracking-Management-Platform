"""URL routing for defects and attachments."""
from django.urls import path

from .views import (
    BugAttachmentCreateView,
    BugCommentListCreateView,
    BugDetailView,
    BugHistoryListView,
    BugTransitionView,
    ProjectBugListCreateView,
    TestRunCaseAttachmentCreateView,
)

urlpatterns = [
    path("projects/<int:project_id>/bugs/", ProjectBugListCreateView.as_view(), name="project-bug-list"),
    path("bugs/<int:pk>/", BugDetailView.as_view(), name="bug-detail"),
    path("bugs/<int:pk>/transition/", BugTransitionView.as_view(), name="bug-transition"),
    path("bugs/<int:pk>/comments/", BugCommentListCreateView.as_view(), name="bug-comments"),
    path("bugs/<int:pk>/history/", BugHistoryListView.as_view(), name="bug-history"),
    path("bugs/<int:pk>/attachments/", BugAttachmentCreateView.as_view(), name="bug-attachments"),
    path(
        "test-run-cases/<int:pk>/attachments/",
        TestRunCaseAttachmentCreateView.as_view(),
        name="testrun-case-attachments",
    ),
]
