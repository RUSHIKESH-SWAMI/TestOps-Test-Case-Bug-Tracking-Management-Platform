"""Root URL configuration for TestOps."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from django.views.generic import TemplateView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    # Frontend pages
    path("", TemplateView.as_view(template_name="dashboard.html"), name="ui-dashboard"),
    path("login/", TemplateView.as_view(template_name="auth/login.html"), name="ui-login"),
    path("register/", TemplateView.as_view(template_name="auth/register.html"), name="ui-register"),
    path("projects/", TemplateView.as_view(template_name="projects.html"), name="ui-projects"),
    path("test-cases/", TemplateView.as_view(template_name="testcases.html"), name="ui-testcases"),
    path("executions/", TemplateView.as_view(template_name="executions.html"), name="ui-executions"),
    path("bugs/", TemplateView.as_view(template_name="bugs.html"), name="ui-bugs"),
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
