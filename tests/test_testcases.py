"""Tests for testcases module (CRUD, nested steps, RBAC, filtering, archiving)."""
import pytest
from django.contrib.auth import get_user_model

from apps.accounts.models import Role
from apps.projects.models import Project, ProjectMember

User = get_user_model()


@pytest.mark.django_db
class TestTestCases:
    def _setup_project_users(self):
        pm_role = Role.objects.get(code="PROJECT_MANAGER")
        qa_role = Role.objects.get(code="QA_ENGINEER")
        dev_role = Role.objects.get(code="DEVELOPER")

        pm = User.objects.create_user(email="pm@tc.com", password="Password123!", first_name="P", last_name="M", role=pm_role)
        qa = User.objects.create_user(email="qa@tc.com", password="Password123!", first_name="Q", last_name="A", role=qa_role)
        dev = User.objects.create_user(email="dev@tc.com", password="Password123!", first_name="D", last_name="V", role=dev_role)
        outsider = User.objects.create_user(email="out@tc.com", password="Password123!", first_name="O", last_name="T", role=qa_role)

        project = Project.objects.create(name="Ecommerce", project_key="ECOM", manager=pm)
        ProjectMember.objects.create(project=project, user=pm)
        ProjectMember.objects.create(project=project, user=qa)
        ProjectMember.objects.create(project=project, user=dev)
        return project, qa, dev, outsider

    def test_create_update_filter_and_archive_test_case(self, api_client):
        project, qa, dev, outsider = self._setup_project_users()

        # Outsider cannot access project test cases
        api_client.force_authenticate(user=outsider)
        assert api_client.get(f"/api/v1/projects/{project.id}/test-cases/").status_code == 403

        # Developer can read but cannot create
        api_client.force_authenticate(user=dev)
        assert api_client.get(f"/api/v1/projects/{project.id}/test-cases/").status_code == 200
        assert (
            api_client.post(
                f"/api/v1/projects/{project.id}/test-cases/",
                {"title": "Dev try", "module": "Auth", "expected_result": "Fail"},
                format="json",
            ).status_code
            == 403
        )

        # QA creates test case with nested steps
        api_client.force_authenticate(user=qa)
        res1 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {
                "title": "Verify login with valid credentials",
                "module": "Authentication",
                "priority": "HIGH",
                "test_type": "FUNCTIONAL",
                "preconditions": "Active user exists",
                "expected_result": "User logs in and sees dashboard",
                "steps": [
                    {"step_number": 1, "action": "Open login page", "expected_result": "Form loads"},
                    {"step_number": 2, "action": "Submit valid credentials", "expected_result": "Dashboard loads"},
                ],
            },
            format="json",
        )
        assert res1.status_code == 201
        assert res1.data["test_case_code"] == "TC-ECOM-001"
        assert len(res1.data["steps"]) == 2
        tc_id = res1.data["id"]

        # Second test case increments atomic counter
        res2 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {
                "title": "Verify cart checkout",
                "module": "Checkout",
                "priority": "MEDIUM",
                "test_type": "REGRESSION",
                "expected_result": "Order placed",
                "steps": [{"step_number": 1, "action": "Click checkout", "expected_result": "Order confirmed"}],
            },
            format="json",
        )
        assert res2.status_code == 201
        assert res2.data["test_case_code"] == "TC-ECOM-002"

        # Filtering by module & priority
        filtered = api_client.get(f"/api/v1/projects/{project.id}/test-cases/?module=Authentication&priority=HIGH")
        assert filtered.status_code == 200
        assert filtered.data["count"] == 1

        # Update test case and replace steps
        patch_res = api_client.patch(
            f"/api/v1/test-cases/{tc_id}/",
            {
                "priority": "CRITICAL",
                "steps": [{"step_number": 1, "action": "Single step", "expected_result": "Success"}],
            },
            format="json",
        )
        assert patch_res.status_code == 200
        assert patch_res.data["priority"] == "CRITICAL"
        assert len(patch_res.data["steps"]) == 1

        # Archive test case (soft delete)
        del_res = api_client.delete(f"/api/v1/test-cases/{tc_id}/")
        assert del_res.status_code == 204
        detail_res = api_client.get(f"/api/v1/test-cases/{tc_id}/")
        assert detail_res.status_code == 200
        assert detail_res.data["is_archived"] is True
