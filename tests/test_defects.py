"""Tests for defects module (bug creation, linking to failed runs, lifecycle, comments, history)."""
import pytest
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.accounts.models import Role
from apps.projects.models import Project, ProjectMember

User = get_user_model()


@pytest.mark.django_db
class TestDefects:
    def _setup_defect_data(self, api_client):
        pm_role = Role.objects.get(code="PROJECT_MANAGER")
        qa_role = Role.objects.get(code="QA_ENGINEER")
        dev_role = Role.objects.get(code="DEVELOPER")

        pm = User.objects.create_user(email="pm@df.com", password="Password123!", first_name="P", last_name="M", role=pm_role)
        qa = User.objects.create_user(email="qa@df.com", password="Password123!", first_name="Q", last_name="A", role=qa_role)
        dev = User.objects.create_user(email="dev@df.com", password="Password123!", first_name="D", last_name="V", role=dev_role)

        project = Project.objects.create(name="Ecommerce", project_key="ECOM", manager=pm)
        ProjectMember.objects.create(project=project, user=pm)
        ProjectMember.objects.create(project=project, user=qa)
        ProjectMember.objects.create(project=project, user=dev)

        api_client.force_authenticate(user=qa)
        tc = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {"title": "Login fails", "module": "Auth", "expected_result": "User logs in"},
            format="json",
        ).data["id"]
        run = api_client.post(
            f"/api/v1/projects/{project.id}/test-runs/",
            {"name": "Auth Run", "release_version": "v1.0", "test_case_ids": [tc]},
            format="json",
        ).data["id"]
        rc_id = api_client.get(f"/api/v1/test-runs/{run}/cases/").data["results"][0]["id"]
        api_client.patch(f"/api/v1/test-run-cases/{rc_id}/", {"status": "FAIL", "actual_result": "500"}, format="json")
        return project, qa, dev, rc_id

    def test_bug_creation_lifecycle_comments_and_history(self, api_client, settings, tmp_path):
        settings.MEDIA_ROOT = tmp_path
        project, qa, dev, rc_id = self._setup_defect_data(api_client)

        # Developer cannot create bugs
        api_client.force_authenticate(user=dev)
        assert (
            api_client.post(
                f"/api/v1/projects/{project.id}/bugs/",
                {
                    "title": "Dev bug",
                    "steps_to_reproduce": "1. Open",
                    "expected_behavior": "OK",
                    "actual_behavior": "Err",
                },
                format="json",
            ).status_code
            == 403
        )

        # QA creates bug linked to failed execution
        api_client.force_authenticate(user=qa)
        bug_res = api_client.post(
            f"/api/v1/projects/{project.id}/bugs/",
            {
                "title": "Login returns 500",
                "description": "Internal server error on valid login",
                "steps_to_reproduce": "1. Open login\n2. Submit valid creds",
                "expected_behavior": "200 OK",
                "actual_behavior": "500 Internal Server Error",
                "severity": "CRITICAL",
                "priority": "HIGH",
                "assigned_to": dev.id,
                "test_run_case_ids": [rc_id],
                "environment": "Staging v1.0",
            },
            format="json",
        )
        assert bug_res.status_code == 201
        assert bug_res.data["bug_code"] == "BUG-ECOM-001"
        assert bug_res.data["status"] == "ASSIGNED"
        bug_id = bug_res.data["id"]

        # Developer transitions: ASSIGNED -> IN_PROGRESS -> RESOLVED -> READY_FOR_QA
        api_client.force_authenticate(user=dev)
        assert api_client.post(f"/api/v1/bugs/{bug_id}/transition/", {"target_status": "IN_PROGRESS"}, format="json").status_code == 200
        assert api_client.post(f"/api/v1/bugs/{bug_id}/transition/", {"target_status": "RESOLVED", "note": "Fixed null check"}, format="json").status_code == 200
        assert api_client.post(f"/api/v1/bugs/{bug_id}/transition/", {"target_status": "READY_FOR_QA"}, format="json").status_code == 200

        # Developer cannot verify/close
        assert api_client.post(f"/api/v1/bugs/{bug_id}/transition/", {"target_status": "VERIFIED"}, format="json").status_code == 403

        # Add comment & attachment
        assert api_client.post(f"/api/v1/bugs/{bug_id}/comments/", {"body": "Deployed fix to staging"}, format="json").status_code == 201
        log_file = SimpleUploadedFile("trace.txt", b"traceback...", content_type="text/plain")
        assert api_client.post(f"/api/v1/bugs/{bug_id}/attachments/", {"file": log_file}, format="multipart").status_code == 201

        # QA verifies and closes
        api_client.force_authenticate(user=qa)
        assert api_client.post(f"/api/v1/bugs/{bug_id}/transition/", {"target_status": "VERIFIED"}, format="json").status_code == 200
        close_res = api_client.post(f"/api/v1/bugs/{bug_id}/transition/", {"target_status": "CLOSED"}, format="json")
        assert close_res.status_code == 200
        assert close_res.data["status"] == "CLOSED"

        # History captures all transitions
        hist_res = api_client.get(f"/api/v1/bugs/{bug_id}/history/")
        assert hist_res.status_code == 200
        assert len(hist_res.data["results"]) >= 5
