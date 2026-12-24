"""Management command to seed realistic demo data for TestOps."""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import Role
from apps.defects.models import Bug, BugComment
from apps.defects.services import BugLifecycleService
from apps.executions.models import TestRunCase
from apps.executions.services import ExecutionService
from apps.projects.models import Project, ProjectMember
from apps.testcases.models import TestCase
from apps.testcases.services import TestCaseService
from apps.testsuites.models import SuiteTestCase, TestSuite

User = get_user_model()


class Command(BaseCommand):
    help = "Seed deterministic demo users, projects, test cases, runs, and bugs."

    @transaction.atomic
    def handle(self, *args, **options):
        roles = {r.code: r for r in Role.objects.all()}
        if len(roles) < 4:
            for code, name in [
                ("ADMIN", "Administrator"),
                ("PROJECT_MANAGER", "Project Manager"),
                ("QA_ENGINEER", "QA Engineer"),
                ("DEVELOPER", "Developer"),
            ]:
                roles[code], _ = Role.objects.get_or_create(code=code, defaults={"name": name})

        admin, _ = User.objects.get_or_create(
            email="admin@testops.dev",
            defaults={
                "first_name": "Alex",
                "last_name": "Admin",
                "role": roles["ADMIN"],
                "is_staff": True,
                "is_superuser": True,
            },
        )
        admin.set_password("DemoPass123!")
        admin.save()

        pm, _ = User.objects.get_or_create(
            email="pm@testops.dev",
            defaults={"first_name": "Priya", "last_name": "Manager", "role": roles["PROJECT_MANAGER"]},
        )
        pm.set_password("DemoPass123!")
        pm.save()

        qa, _ = User.objects.get_or_create(
            email="qa@testops.dev",
            defaults={"first_name": "Quinn", "last_name": "Tester", "role": roles["QA_ENGINEER"]},
        )
        qa.set_password("DemoPass123!")
        qa.save()

        dev, _ = User.objects.get_or_create(
            email="dev@testops.dev",
            defaults={"first_name": "Devon", "last_name": "Builder", "role": roles["DEVELOPER"]},
        )
        dev.set_password("DemoPass123!")
        dev.save()

        ecom, created_ecom = Project.objects.get_or_create(
            project_key="ECOM",
            defaults={
                "name": "E-commerce Platform",
                "description": "Core web storefront, cart, and checkout workflows.",
                "status": Project.Status.ACTIVE,
                "manager": pm,
            },
        )
        for u in (admin, pm, qa, dev):
            ProjectMember.objects.get_or_create(project=ecom, user=u)

        pay, _ = Project.objects.get_or_create(
            project_key="PAY",
            defaults={
                "name": "Payments Gateway",
                "description": "Card tokenization, 3DS verification, and refund webhooks.",
                "status": Project.Status.ACTIVE,
                "manager": pm,
            },
        )
        for u in (admin, pm, qa, dev):
            ProjectMember.objects.get_or_create(project=pay, user=u)

        if created_ecom:
            tc1 = TestCaseService.create_test_case(
                ecom,
                {
                    "title": "Verify login with valid credentials",
                    "module": "Authentication",
                    "priority": TestCase.Priority.HIGH,
                    "test_type": TestCase.TestType.FUNCTIONAL,
                    "expected_result": "User logs in and sees the dashboard.",
                    "steps": [
                        {"step_number": 1, "action": "Open login page", "expected_result": "Form renders"},
                        {"step_number": 2, "action": "Submit valid credentials", "expected_result": "Dashboard loads"},
                    ],
                },
                created_by=qa,
            )
            tc2 = TestCaseService.create_test_case(
                ecom,
                {
                    "title": "Add item to shopping cart",
                    "module": "Cart",
                    "priority": TestCase.Priority.HIGH,
                    "test_type": TestCase.TestType.FUNCTIONAL,
                    "expected_result": "Cart badge increments by 1.",
                },
                created_by=qa,
            )
            tc3 = TestCaseService.create_test_case(
                ecom,
                {
                    "title": "Apply expired promo code at checkout",
                    "module": "Checkout",
                    "priority": TestCase.Priority.MEDIUM,
                    "test_type": TestCase.TestType.REGRESSION,
                    "expected_result": "Inline error states promo code is expired.",
                },
                created_by=qa,
            )
            tc4 = TestCaseService.create_test_case(
                ecom,
                {
                    "title": "Complete order with saved card",
                    "module": "Checkout",
                    "priority": TestCase.Priority.CRITICAL,
                    "test_type": TestCase.TestType.SMOKE,
                    "expected_result": "Order confirmation page displays order ID.",
                },
                created_by=qa,
            )

            suite, _ = TestSuite.objects.get_or_create(
                project=ecom,
                name="Release v2.1 Smoke Suite",
                defaults={"description": "Critical path checks before release", "module": "Core", "created_by": qa},
            )
            for idx, tc in enumerate((tc1, tc2, tc3, tc4), start=1):
                SuiteTestCase.objects.get_or_create(test_suite=suite, test_case=tc, defaults={"sort_order": idx})

            run = ExecutionService.create_test_run(
                ecom,
                {
                    "name": "v2.1.0 Release Candidate",
                    "release_version": "v2.1.0",
                    "suite_id": suite.id,
                    "assigned_to": qa,
                },
                created_by=qa,
            )
            run_cases = list(run.run_cases.order_by("id"))
            ExecutionService.record_result(run_cases[0], {"status": TestRunCase.Status.PASS, "actual_result": "Dashboard loaded in 320ms"}, executed_by=qa)
            ExecutionService.record_result(run_cases[1], {"status": TestRunCase.Status.PASS, "actual_result": "Cart updated"}, executed_by=qa)
            ExecutionService.record_result(run_cases[2], {"status": TestRunCase.Status.FAIL, "actual_result": "500 Internal Server Error on /api/checkout/promo"}, executed_by=qa)

            bug1 = BugLifecycleService.create_bug(
                ecom,
                {
                    "title": "Expired promo code triggers 500 error at checkout",
                    "steps_to_reproduce": "1. Add item to cart\n2. Enter EXPIRED20\n3. Click Apply",
                    "expected_behavior": "400 Bad Request with validation message",
                    "actual_behavior": "500 Internal Server Error",
                    "severity": Bug.Severity.CRITICAL,
                    "priority": Bug.Priority.HIGH,
                    "assigned_to": dev,
                    "test_run_case_ids": [run_cases[2].id],
                },
                reported_by=qa,
            )
            BugLifecycleService.transition_status(bug1, Bug.Status.IN_PROGRESS, dev, "Investigating promo validator")
            BugLifecycleService.transition_status(bug1, Bug.Status.RESOLVED, dev, "Handled expired date exception")
            BugLifecycleService.transition_status(bug1, Bug.Status.READY_FOR_QA, dev, "Deployed to staging")
            BugComment.objects.create(bug=bug1, author=dev, body="Fixed null check in PromoCodeService; ready for QA retest.")

            BugLifecycleService.create_bug(
                ecom,
                {
                    "title": "Cart drawer overlaps mobile navbar on 375px viewport",
                    "steps_to_reproduce": "1. Open storefront on 375px screen\n2. Tap Cart icon",
                    "expected_behavior": "Drawer renders cleanly below header",
                    "actual_behavior": "Top 12px clipped by sticky header",
                    "severity": Bug.Severity.MEDIUM,
                    "priority": Bug.Priority.MEDIUM,
                    "assigned_to": dev,
                },
                reported_by=qa,
            )

        self.stdout.write(self.style.SUCCESS("Demo data seeded successfully."))
