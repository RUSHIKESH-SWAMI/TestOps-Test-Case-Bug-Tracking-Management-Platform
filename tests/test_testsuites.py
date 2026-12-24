"""Tests for testsuites module (CRUD, adding/removing/reusing test cases, RBAC)."""
import pytest
from django.contrib.auth import get_user_model

from apps.accounts.models import Role
from apps.projects.models import Project, ProjectMember

User = get_user_model()


@pytest.mark.django_db
class TestTestSuites:
    def _setup_suite_data(self, api_client):
        pm_role = Role.objects.get(code="PROJECT_MANAGER")
        qa_role = Role.objects.get(code="QA_ENGINEER")
        dev_role = Role.objects.get(code="DEVELOPER")

        pm = User.objects.create_user(email="pm@ts.com", password="Password123!", first_name="P", last_name="M", role=pm_role)
        qa = User.objects.create_user(email="qa@ts.com", password="Password123!", first_name="Q", last_name="A", role=qa_role)
        dev = User.objects.create_user(email="dev@ts.com", password="Password123!", first_name="D", last_name="V", role=dev_role)

        project = Project.objects.create(name="Ecommerce", project_key="ECOM", manager=pm)
        ProjectMember.objects.create(project=project, user=pm)
        ProjectMember.objects.create(project=project, user=qa)
        ProjectMember.objects.create(project=project, user=dev)

        api_client.force_authenticate(user=qa)
        tc1 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {"title": "Login valid", "module": "Auth", "expected_result": "OK"},
            format="json",
        ).data["id"]
        tc2 = api_client.post(
            f"/api/v1/projects/{project.id}/test-cases/",
            {"title": "Login invalid", "module": "Auth", "expected_result": "Error"},
            format="json",
        ).data["id"]
        return project, qa, dev, tc1, tc2

    def test_suite_crud_and_case_reuse(self, api_client):
        project, qa, dev, tc1, tc2 = self._setup_suite_data(api_client)

        # QA creates two suites
        api_client.force_authenticate(user=qa)
        s1_res = api_client.post(
            f"/api/v1/projects/{project.id}/test-suites/",
            {"name": "Authentication Suite", "description": "Auth tests", "module": "Auth"},
            format="json",
        )
        assert s1_res.status_code == 201
        s1_id = s1_res.data["id"]

        s2_res = api_client.post(
            f"/api/v1/projects/{project.id}/test-suites/",
            {"name": "Smoke Suite", "description": "Release smoke", "module": "Core"},
            format="json",
        )
        assert s2_res.status_code == 201
        s2_id = s2_res.data["id"]

        # Add tc1 and tc2 to s1; reuse tc1 in s2
        add1 = api_client.post(f"/api/v1/test-suites/{s1_id}/cases/", {"test_case_ids": [tc1, tc2]}, format="json")
        assert add1.status_code == 200
        assert add1.data["test_case_count"] == 2

        add2 = api_client.post(f"/api/v1/test-suites/{s2_id}/cases/", {"test_case_ids": [tc1]}, format="json")
        assert add2.status_code == 200
        assert add2.data["test_case_count"] == 1

        # Remove tc2 from s1
        rem = api_client.delete(f"/api/v1/test-suites/{s1_id}/cases/", {"test_case_ids": [tc2]}, format="json")
        assert rem.status_code == 200
        assert rem.data["test_case_count"] == 1

        # Developer can read suite but cannot create
        api_client.force_authenticate(user=dev)
        assert api_client.get(f"/api/v1/test-suites/{s1_id}/").status_code == 200
        assert (
            api_client.post(
                f"/api/v1/projects/{project.id}/test-suites/",
                {"name": "Dev Suite"},
                format="json",
            ).status_code
            == 403
        )
