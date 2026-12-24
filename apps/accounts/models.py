"""Models for accounts (Role and custom User)."""
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models


class Role(models.Model):
    """Global RBAC role assigned to each user."""

    class Code(models.TextChoices):
        ADMIN = "ADMIN", "Administrator"
        PROJECT_MANAGER = "PROJECT_MANAGER", "Project Manager"
        QA_ENGINEER = "QA_ENGINEER", "QA Engineer"
        DEVELOPER = "DEVELOPER", "Developer"

    code = models.CharField(max_length=30, unique=True, choices=Code.choices)
    name = models.CharField(max_length=60)
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "roles"
        ordering = ["id"]

    def __str__(self) -> str:
        return self.name


class UserManager(BaseUserManager):
    """Custom manager for email-based User authentication."""

    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address.")
        email = self.normalize_email(email)

        if "role" not in extra_fields and "role_id" not in extra_fields:
            default_role, _ = Role.objects.get_or_create(
                code=Role.Code.QA_ENGINEER,
                defaults={"name": "QA Engineer"},
            )
            extra_fields["role"] = default_role

        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        admin_role, _ = Role.objects.get_or_create(
            code=Role.Code.ADMIN,
            defaults={"name": "Administrator"},
        )
        extra_fields["role"] = admin_role
        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Custom User model using email as the unique identifier."""

    email = models.EmailField(max_length=255, unique=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    role = models.ForeignKey(
        Role,
        on_delete=models.RESTRICT,
        related_name="users",
    )
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    class Meta:
        db_table = "users"
        indexes = [
            models.Index(fields=["role", "is_active"], name="idx_users_role_active"),
        ]
        ordering = ["id"]

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    def __str__(self) -> str:
        return f"{self.email} ({self.role.code})"
