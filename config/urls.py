"""Root URL configuration for TestOps."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    # API v1
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.accounts.user_urls")),
    path("api/v1/projects/", include("apps.projects.urls")),
    path("api/v1/", include("apps.testcases.urls")),
    path("api/v1/", include("apps.testsuites.urls")),
    path("api/v1/", include("apps.executions.urls")),
    path("api/v1/", include("apps.defects.urls")),
    path("api/v1/reports/", include("apps.reports.urls")),
    # OpenAPI / Swagger Docs
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
