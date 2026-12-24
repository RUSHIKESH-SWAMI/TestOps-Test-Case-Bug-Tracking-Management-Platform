"""Tests for accounts module (auth, JWT, password reset, admin user management)."""
import pytest
from django.core import mail
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from apps.accounts.models import Role

User = get_user_model()


@pytest.mark.django_db
class TestAuthAndUsers:
    def test_roles_seeded(self):
        codes = set(Role.objects.values_list("code", flat=True))
        assert codes == {"ADMIN", "PROJECT_MANAGER", "QA_ENGINEER", "DEVELOPER"}

    def test_register_and_login_jwt(self, api_client):
        res = api_client.post(
            "/api/v1/auth/register/",
            {
                "email": "qa1@example.com",
                "first_name": "Alice",
                "last_name": "Tester",
                "password": "StrongPassword123!",
            },
            format="json",
        )
        assert res.status_code == 201
        assert User.objects.get(email="qa1@example.com").role.code == "QA_ENGINEER"

        login_res = api_client.post(
            "/api/v1/auth/login/",
            {"email": "qa1@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        assert login_res.status_code == 200
        assert "access" in login_res.data
        assert "refresh" in login_res.data
        assert login_res.data["user"]["role_code"] == "QA_ENGINEER"

        # Access /me/
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}")
        me_res = api_client.get("/api/v1/auth/me/")
        assert me_res.status_code == 200
        assert me_res.data["email"] == "qa1@example.com"

        # Logout blacklists refresh token
        logout_res = api_client.post(
            "/api/v1/auth/logout/",
            {"refresh": login_res.data["refresh"]},
            format="json",
        )
        assert logout_res.status_code == 200

        refresh_res = api_client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": login_res.data["refresh"]},
            format="json",
        )
        assert refresh_res.status_code == 401

    def test_password_reset_flow(self, api_client):
        user = User.objects.create_user(
            email="dev1@example.com",
            password="OldPassword123!",
            first_name="Bob",
            last_name="Dev",
        )
        res = api_client.post("/api/v1/auth/password-reset/", {"email": "dev1@example.com"}, format="json")
        assert res.status_code == 200
        assert len(mail.outbox) == 1

        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        confirm_res = api_client.post(
            "/api/v1/auth/password-reset/confirm/",
            {"uid": uid, "token": token, "new_password": "NewStrongPassword123!"},
            format="json",
        )
        assert confirm_res.status_code == 200

        user.refresh_from_db()
        assert user.check_password("NewStrongPassword123!")

    def test_admin_only_user_management(self, api_client):
        qa_role = Role.objects.get(code="QA_ENGINEER")
        qa = User.objects.create_user(
            email="qa@example.com", password="Password123!", first_name="Q", last_name="A", role=qa_role
        )
        admin = User.objects.create_superuser(
            email="admin@example.com", password="Password123!", first_name="Ad", last_name="Min"
        )

        # QA cannot list or create users
        api_client.force_authenticate(user=qa)
        assert api_client.get("/api/v1/users/").status_code == 403

        # Admin can create and deactivate users
        api_client.force_authenticate(user=admin)
        create_res = api_client.post(
            "/api/v1/users/",
            {
                "email": "pm@example.com",
                "first_name": "Pat",
                "last_name": "Manager",
                "password": "Password123!",
                "role_code": "PROJECT_MANAGER",
            },
            format="json",
        )
        assert create_res.status_code == 201
        pm_id = create_res.data["id"]

        del_res = api_client.delete(f"/api/v1/users/{pm_id}/")
        assert del_res.status_code == 204
        assert User.objects.get(pk=pm_id).is_active is False
