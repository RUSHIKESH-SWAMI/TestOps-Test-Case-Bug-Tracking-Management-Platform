"""Filters for defects."""
import django_filters

from .models import Bug


class BugFilter(django_filters.FilterSet):
    class Meta:
        model = Bug
        fields = ["status", "severity", "priority", "assigned_to", "reported_by"]
