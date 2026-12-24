"""Tests for projects module (CRUD, RBAC, member assignment, atomic counters)."""
import pytest
from django.contrib.auth import get_user_model

from apps.accounts.models import Role
from apps.projects.models import Project
from apps.projects.services import ProjectCounterService

User = get_user_model()


@pytest.mark.django_db
class TestProjects:
    def test_project_lifecycle_and_membership_rbac(self, api_client):
        pm_role = Role.objects.get(code="PROJECT_MANAGER")
        qa_role = Role.objects.get(code="QA_ENGINEER")

        pm = User.objects.create_user(
            email="pm@example.com", password="Password123!", first_name="Pat", last_name="PM", role=pm_role
        )
        qa1 = User.objects.create_user(
            email="qa1@example.com", password="Password123!", first_name="Q1", last_name="QA", role=qa_role
        )
        qa2 = User.objects.create_user(
            email="qa2@example.com", password="Password123!", first_name="Q2", last_name="QA", role=qa_role
        )

        # QA cannot create a project
        api_client.force_authenticate(user=qa1)
        forbidden_res = api_client.post(
            "/api/v1/projects/",
            {"name": "Shop", "project_key": "ECOM"},
            format="json",
        )
        assert forbidden_res.status_code == 403

        # PM creates project
        api_client.force_authenticate(user=pm)
        create_res = api_client.post(
            "/api/v1/projects/",
            {
                "name": "E-commerce Platform",
                "project_key": "ecom",
                "description": "Online store",
                "start_date": "2026-01-01",
                "end_date": "2026-06-01",
            },
            format="json",
        )
        assert create_res.status_code == 201
        assert create_res.data["project_key"] == "ECOM"
        project_id = create_res.data["id"]

        # Add qa1 as member
        add_res = api_client.post(
            f"/api/v1/projects/{project_id}/members/",
            {"user_id": qa1.id},
            format="json",
        )
        assert add_res.status_code == 201

        # qa1 sees the project; qa2 does not
        api_client.force_authenticate(user=qa1)
        assert api_client.get("/api/v1/projects/").data["count"] == 1
        assert api_client.get(f"/api/v1/projects/{project_id}/").status_code == 200

        api_client.force_authenticate(user=qa2)
        assert api_client.get("/api/v1/projects/").data["count"] == 0
        assert api_client.get(f"/api/v1/projects/{project_id}/").status_code == 404

        # PM archives project
        api_client.force_authenticate(user=pm)
        assert api_client.delete(f"/api/v1/projects/{project_id}/").status_code == 204
        assert Project.objects.get(pk=project_id).status == Project.Status.ARCHIVED

    def test_atomic_project_counters(self):
        pm_role = Role.objects.get(code="PROJECT_MANAGER")
        pm = User.objects.create_user(
            email="pm2@example.com", password="Password123!", first_name="P", last_name="M", role=pm_role
        )
        project = Project.objects.create(name="Billing", project_key="BILL", manager=pm)

        assert ProjectCounterService.next_test_case_code(project.id) == "TC-BILL-001"
        assert ProjectCounterService.next_test_case_code(project.id) == "TC-BILL-002"
        assert ProjectCounterService.next_bug_code(project.id) == "BUG-BILL-001"
