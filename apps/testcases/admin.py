"""Admin registration for testcases."""
from django.contrib import admin

from .models import TestCase, TestStep


class TestStepInline(admin.TabularInline):
    model = TestStep
    extra = 1


@admin.register(TestCase)
class TestCaseAdmin(admin.ModelAdmin):
    list_display = ("id", "test_case_code", "title", "project", "module", "priority", "is_archived")
    list_filter = ("priority", "test_type", "is_archived")
    search_fields = ("test_case_code", "title", "module")
    inlines = [TestStepInline]
