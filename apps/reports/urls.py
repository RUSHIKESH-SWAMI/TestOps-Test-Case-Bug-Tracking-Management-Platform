"""URL routing for reports (/api/v1/reports/)."""
from django.urls import path

from .views import DashboardReportView, ProjectProgressReportView, TestRunReportView

urlpatterns = [
    path("dashboard/", DashboardReportView.as_view(), name="report-dashboard"),
    path("test-runs/<int:pk>/", TestRunReportView.as_view(), name="report-testrun"),
    path("projects/<int:project_id>/progress/", ProjectProgressReportView.as_view(), name="report-project-progress"),
]
