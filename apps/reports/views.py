"""Views for reports and analytics."""
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .services import ReportService


class DashboardReportView(APIView):
    """Real-time dashboard KPIs filterable by project_id and date range."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        raw_project_id = request.query_params.get("project_id")
        project_id = None
        if raw_project_id:
            if not raw_project_id.isdigit():
                return Response({"project_id": "Must be a positive integer."}, status=status.HTTP_400_BAD_REQUEST)
            project_id = int(raw_project_id)
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        data = ReportService.get_dashboard_summary(
            request.user, project_id=project_id, date_from=date_from, date_to=date_to
        )
        return Response(data, status=status.HTTP_200_OK)


class TestRunReportView(APIView):
    """Detailed report for a single test run."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        status_filter = request.query_params.get("status")
        data = ReportService.get_test_run_report(request.user, pk, status_filter=status_filter)
        return Response(data, status=status.HTTP_200_OK)


class ProjectProgressReportView(APIView):
    """Project-wise testing progress and bug summary."""

    permission_classes = [IsAuthenticated]

    def get(self, request, project_id: int):
        data = ReportService.get_project_progress(request.user, project_id)
        return Response(data, status=status.HTTP_200_OK)
