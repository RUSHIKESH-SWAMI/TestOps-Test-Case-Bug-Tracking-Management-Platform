"""Admin registration for projects."""
from django.contrib import admin

from .models import Project, ProjectMember


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ("id", "project_key", "name", "status", "manager", "created_at")
    list_filter = ("status",)
    search_fields = ("project_key", "name")


@admin.register(ProjectMember)
class ProjectMemberAdmin(admin.ModelAdmin):
    list_display = ("id", "project", "user", "assigned_at")
    search_fields = ("project__project_key", "user__email")
