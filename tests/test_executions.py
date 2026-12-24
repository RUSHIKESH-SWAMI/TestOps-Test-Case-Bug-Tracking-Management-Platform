"""Tests for executions module (test runs, results, pass rate, immutable history, attachments)."""
import pytest
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.accounts.models import Role
from apps.projects.models import Project, ProjectMember

User = get_user_model()


@pytest.mark.django_db
class TestExecutions:
    def _setup_execution_data(self, api_client):
        pm_role = Role.objects.get(code="PROJECT_MANAGER")
        qa_role = Role.objects.get(code="QA_ENGINEER")
        dev_role = Role.objects.get(code="DEVELOPER")

        pm = User.objects.create_user(email="pm@ex.com", password="Password123!", first_name="P", last_name="M", role=pm_role)
        qa = User.objects.create_user(email="qa@ex.com", password="Password123!", first_name="Q", last_name="A", role=qa_role)
        dev = User.objects.create_user(email="dev@ex.com", password="Password123!", first_name="D", last_name="V", role=dev_role)

        project = Project.objects.create(name="Ecommerce", project_key="ECOM", manager=pm)
        ProjectMember.objects.create(project=project, user=pm)
        ProjectMember.objects.create(project=project, user=qa)
        ProjectMember.objects.create(project=project, user=dev)

        api_client.force_authenticate(user=qa)
        tc1 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {"title": "Login valid", "module": "Auth", "expected_result": "Dashboard loads"},
            format="json",
        ).data["id"]
        tc2 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {"title": "Add to cart", "module": "Cart", "expected_result": "Item added"},
            format="json",
        ).data["id"]

        suite = api_client.post(
            f"/api/v1/projects/{project.id}/test-suites/",
            {"name": "Release Suite"},
            format="json",
        ).data["id"]
        api_client.post(f"/api/v1/test-suites/{suite}/cases/", {"test_case_ids": [tc1, tc2]}, format="json")
        return project, qa, dev, tc1, tc2, suite

    def test_test_run_execution_stats_and_immutable_history(self, api_client, settings, tmp_path):
        settings.MEDIA_ROOT = tmp_path
        project, qa, dev, tc1, tc2, suite = self._setup_execution_data(api_client)

        api_client.force_authenticate(user=qa)
        run1_res = api_client.post(
            f"/api/v1/projects/{project.id}/test-runs/",
            {
                "name": "Sprint 1 Regression",
                "release_version": "v1.0.0",
                "suite_id": suite,
                "assigned_to": qa.id,
            },
            format="json",
        )
        assert run1_res.status_code == 201
        run1_id = run1_res.data["id"]
        assert run1_res.data["stats"]["total"] == 2
        assert run1_res.data["stats"]["not_executed"] == 2

        cases_res = api_client.get(f"/api/v1/test-runs/{run1_id}/cases/")
        assert cases_res.status_code == 200
        rc1_id = cases_res.data["results"][0]["id"]
        rc2_id = cases_res.data["results"][1]["id"]

        # Developer cannot record execution results
        api_client.force_authenticate(user=dev)
        assert (
            api_client.patch(f"/api/v1/test-run-cases/{rc1_id}/", {"status": "PASS"}, format="json").status_code
            == 403
        )

        # QA records PASS on rc1 and FAIL on rc2
        api_client.force_authenticate(user=qa)
        assert (
            api_client.patch(
                f"/api/v1/test-run-cases/{rc1_id}/",
                {"status": "PASS", "actual_result": "Logged in", "comment": "OK"},
                format="json",
            ).status_code
            == 200
        )
        assert (
            api_client.patch(
                f"/api/v1/test-run-cases/{rc2_id}/",
                {"status": "FAIL", "actual_result": "500 Error", "comment": "Cart crashed"},
                format="json",
            ).status_code
            == 200
        )

        # Upload screenshot attachment to failed execution
        screenshot = SimpleUploadedFile("error.png", b"png-bytes", content_type="image/png")
        att_res = api_client.post(
            f"/api/v1/test-run-cases/{rc2_id}/attachments/",
            {"file": screenshot},
            format="multipart",
        )
        assert att_res.status_code == 201

        # Verify run stats (1 PASS, 1 FAIL => 50.0%)
        run1_detail = api_client.get(f"/api/v1/test-runs/{run1_id}/")
        assert run1_detail.data["stats"]["passed"] == 1
        assert run1_detail.data["stats"]["failed"] == 1
        assert run1_detail.data["stats"]["pass_rate"] == 50.0

        # Edit tc1 title and create a second run -> run1 snapshot & result remain preserved
        api_client.patch(f"/api/v1/test-cases/{tc1}/", {"title": "Login valid (Updated)"}, format="json")
        run2_res = api_client.post(
            f"/api/v1/projects/{project.id}/test-runs/",
            {"name": "Sprint 2 Regression", "release_version": "v1.1.0", "test_case_ids": [tc1]},
            format="json",
        )
        assert run2_res.status_code == 201

        # Check execution history for tc1
        hist_res = api_client.get(f"/api/v1/test-cases/{tc1}/history/")
        assert hist_res.status_code == 200
        assert hist_res.data["count"] == 2
        titles = {item["test_case_title_snapshot"] for item in hist_res.data["results"]}
        assert "Login valid" in titles
        assert "Login valid (Updated)" in titles
