"""URL routing for executions."""
from django.urls import path

from .views import (
    ProjectTestRunListCreateView,
    TestCaseHistoryView,
    TestRunCaseRecordView,
    TestRunCasesListView,
    TestRunDetailView,
)

urlpatterns = [
    path("projects/<int:project_id>/test-runs/", ProjectTestRunListCreateView.as_view(), name="project-testrun-list"),
    path("test-runs/<int:pk>/", TestRunDetailView.as_view(), name="testrun-detail"),
    path("test-runs/<int:pk>/cases/", TestRunCasesListView.as_view(), name="testrun-cases"),
    path("test-run-cases/<int:pk>/", TestRunCaseRecordView.as_view(), name="testrun-case-record"),
    path("test-cases/<int:pk>/history/", TestCaseHistoryView.as_view(), name="testcase-history"),
]
