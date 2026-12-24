"""Data migration to seed default RBAC roles."""
from django.db import migrations


def seed_roles(apps, schema_editor):
    Role = apps.get_model("accounts", "Role")
    defaults = [
        ("ADMIN", "Administrator", "Full system access including user and role management."),
        ("PROJECT_MANAGER", "Project Manager", "Manage projects, members, and review reports."),
        ("QA_ENGINEER", "QA Engineer", "Create test cases, suites, execute runs, and report/verify bugs."),
        ("DEVELOPER", "Developer", "Investigate and resolve assigned bugs."),
    ]
    for code, name, description in defaults:
        Role.objects.get_or_create(code=code, defaults={"name": name, "description": description})


def unseed_roles(apps, schema_editor):
    Role = apps.get_model("accounts", "Role")
    Role.objects.filter(code__in=["ADMIN", "PROJECT_MANAGER", "QA_ENGINEER", "DEVELOPER"]).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_roles, reverse_code=unseed_roles),
    ]
