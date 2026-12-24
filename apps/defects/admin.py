"""Admin registration for defects."""
from django.contrib import admin

from .models import Attachment, Bug, BugComment, BugHistory


@admin.register(Bug)
class BugAdmin(admin.ModelAdmin):
    list_display = ("id", "bug_code", "title", "project", "severity", "priority", "status", "assigned_to")
    list_filter = ("status", "severity", "priority")
    search_fields = ("bug_code", "title")


admin.site.register(BugComment)
admin.site.register(BugHistory)
admin.site.register(Attachment)
