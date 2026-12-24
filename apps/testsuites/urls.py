"""URL routing for testsuites."""
from django.urls import path

from .views import ProjectTestSuiteListCreateView, TestSuiteCasesView, TestSuiteDetailView

urlpatterns = [
    path("projects/<int:project_id>/test-suites/", ProjectTestSuiteListCreateView.as_view(), name="project-testsuite-list"),
    path("test-suites/<int:pk>/", TestSuiteDetailView.as_view(), name="testsuite-detail"),
    path("test-suites/<int:pk>/cases/", TestSuiteCasesView.as_view(), name="testsuite-cases"),
]
