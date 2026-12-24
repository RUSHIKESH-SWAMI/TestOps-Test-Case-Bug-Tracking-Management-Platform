"""Admin registration for testsuites."""
from django.contrib import admin

from .models import SuiteTestCase, TestSuite


class SuiteTestCaseInline(admin.TabularInline):
    model = SuiteTestCase
    extra = 1


@admin.register(TestSuite)
class TestSuiteAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "project", "module", "created_by", "created_at")
    search_fields = ("name", "module")
    inlines = [SuiteTestCaseInline]
