"""Filters for testcases."""
import django_filters

from .models import TestCase


class TestCaseFilter(django_filters.FilterSet):
    module = django_filters.CharFilter(field_name="module", lookup_expr="iexact")

    class Meta:
        model = TestCase
        fields = ["module", "priority", "test_type", "is_archived"]
