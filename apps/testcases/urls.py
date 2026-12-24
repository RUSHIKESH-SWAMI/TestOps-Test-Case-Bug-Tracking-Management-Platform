"""URL routing for testcases."""
from django.urls import path

from .views import ProjectTestCaseListCreateView, TestCaseDetailView

urlpatterns = [
    path("projects/<int:project_id>/test-cases/", ProjectTestCaseListCreateView.as_view(), name="project-testcase-list"),
    path("test-cases/<int:pk>/", TestCaseDetailView.as_view(), name="testcase-detail"),
]
