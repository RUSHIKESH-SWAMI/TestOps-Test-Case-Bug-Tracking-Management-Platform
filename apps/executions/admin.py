"""Admin registration for executions."""
from django.contrib import admin

from .models import TestRun, TestRunCase


class TestRunCaseInline(admin.TabularInline):
    model = TestRunCase
    extra = 0
    readonly_fields = ("test_case", "test_case_title_snapshot", "status", "executed_by", "executed_at")


@admin.register(TestRun)
class TestRunAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "project", "release_version", "status", "assigned_to", "created_at")
    list_filter = ("status",)
    search_fields = ("name", "release_version")
    inlines = [TestRunCaseInline]
