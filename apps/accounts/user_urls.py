"""URL routing for user and role management (/api/v1/users/, /api/v1/roles/)."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import RoleListView, UserViewSet

router = DefaultRouter()
router.register("users", UserViewSet, basename="user")

urlpatterns = [
    path("", include(router.urls)),
    path("roles/", RoleListView.as_view(), name="role-list"),
]
