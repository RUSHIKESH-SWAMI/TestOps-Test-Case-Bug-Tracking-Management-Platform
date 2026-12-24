"""Tests for reports module (dashboard KPIs, run reports, project progress) and frontend routes."""
import pytest
from django.contrib.auth import get_user_model

from apps.accounts.models import Role
from apps.projects.models import Project, ProjectMember

User = get_user_model()


@pytest.mark.django_db
class TestReportsAndFrontend:
    def _seed_reporting_data(self, api_client):
        pm_role = Role.objects.get(code="PROJECT_MANAGER")
        qa_role = Role.objects.get(code="QA_ENGINEER")
        dev_role = Role.objects.get(code="DEVELOPER")

        pm = User.objects.create_user(email="pm@rep.com", password="Password123!", first_name="P", last_name="M", role=pm_role)
        qa = User.objects.create_user(email="qa@rep.com", password="Password123!", first_name="Q", last_name="A", role=qa_role)
        dev = User.objects.create_user(email="dev@rep.com", password="Password123!", first_name="D", last_name="V", role=dev_role)
        outsider = User.objects.create_user(email="out@rep.com", password="Password123!", first_name="O", last_name="T", role=qa_role)

        project = Project.objects.create(name="Ecommerce", project_key="ECOM", manager=pm)
        ProjectMember.objects.create(project=project, user=pm)
        ProjectMember.objects.create(project=project, user=qa)
        ProjectMember.objects.create(project=project, user=dev)

        api_client.force_authenticate(user=qa)
        tc1 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {"title": "Login", "module": "Auth", "expected_result": "OK"},
            format="json",
        ).data["id"]
        tc2 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {"title": "Checkout", "module": "Cart", "expected_result": "OK"},
            format="json",
        ).data["id"]

        run_id = api_client.post(
            f"/api/v1/projects/{project.id}/test-runs/",
            {"name": "Release Run", "release_version": "v1.0", "test_case_ids": [tc1, tc2]},
            format="json",
        ).data["id"]
        cases = api_client.get(f"/api/v1/test-runs/{run_id}/cases/").data["results"]
        api_client.patch(f"/api/v1/test-run-cases/{cases[0]['id']}/", {"status": "PASS"}, format="json")
        api_client.patch(f"/api/v1/test-run-cases/{cases[1]['id']}/", {"status": "FAIL"}, format="json")

        api_client.post(
            f"/api/v1/projects/{project.id}/bugs/",
            {
                "title": "Checkout fails",
                "steps_to_reproduce": "1. Checkout",
                "expected_behavior": "Order placed",
                "actual_behavior": "500 Error",
                "severity": "CRITICAL",
                "priority": "HIGH",
                "assigned_to": dev.id,
                "test_run_case_ids": [cases[1]["id"]],
            },
            format="json",
        )
        return project, pm, qa, outsider, run_id

    def test_dashboard_run_and_project_reports(self, api_client):
        project, pm, qa, outsider, run_id = self._seed_reporting_data(api_client)

        api_client.force_authenticate(user=pm)
        dash_res = api_client.get("/api/v1/reports/dashboard/")
        assert dash_res.status_code == 200
        assert dash_res.data["active_projects"] == 1
        assert dash_res.data["total_test_cases"] == 2
        assert dash_res.data["passed_tests"] == 1
        assert dash_res.data["failed_tests"] == 1
        assert dash_res.data["open_bugs"] == 1
        assert dash_res.data["closed_bugs"] == 0
        assert dash_res.data["bug_severity_distribution"]["CRITICAL"] == 1

        # Filter dashboard by project_id
        filtered_dash = api_client.get(f"/api/v1/reports/dashboard/?project_id={project.id}")
        assert filtered_dash.status_code == 200
        assert filtered_dash.data["total_test_cases"] == 2

        # Run report filtered by status=FAIL
        run_rep = api_client.get(f"/api/v1/reports/test-runs/{run_id}/?status=FAIL")
        assert run_rep.status_code == 200
        assert run_rep.data["stats"]["pass_rate"] == 50.0
        assert len(run_rep.data["cases"]) == 1
        assert run_rep.data["cases"][0]["status"] == "FAIL"

        # Project progress report
        prog_res = api_client.get(f"/api/v1/reports/projects/{project.id}/progress/")
        assert prog_res.status_code == 200
        assert prog_res.data["project_key"] == "ECOM"
        assert prog_res.data["total_test_cases"] == 2

        # Outsider is denied access to project progress
        api_client.force_authenticate(user=outsider)
        assert api_client.get(f"/api/v1/reports/projects/{project.id}/progress/").status_code == 403

    def test_frontend_template_routes_render(self, client):
        for route in ["/", "/login/", "/register/", "/projects/", "/test-cases/", "/executions/", "/bugs/"]:
            res = client.get(route)
            assert res.status_code == 200, f"Expected 200 for {route}, got {res.status_code}"
