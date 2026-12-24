# TestOps – Low-Level Design (LLD)

## 1. Project Directory Structure

Each Django app follows a clean layered pattern: `models.py` (data), `serializers.py` (validation & I/O), `services.py` (business logic & transactions), `permissions.py` (RBAC), `filters.py` (query filtering), and `views.py` (thin HTTP handlers).

```text
testops/
├── config/
│   ├── settings/
│   │   ├── base.py
│   │   ├── local.py
│   │   └── production.py
│   ├── urls.py                  # Root URL routing (/api/v1/... & template routes)
│   └── wsgi.py
├── apps/
│   ├── accounts/                # Custom User, Role, JWT auth, password reset
│   │   ├── models.py
│   │   ├── permissions.py       # IsAdmin, IsProjectManager, IsQAEngineer, IsDeveloper
│   │   ├── serializers.py
│   │   └── views.py
│   ├── projects/                # Projects, ProjectMembers, atomic ID sequences
│   │   ├── models.py
│   │   ├── permissions.py       # IsProjectMember, IsProjectManagerOrAdmin
│   │   ├── services.py          # ProjectCounterService
│   │   ├── serializers.py
│   │   └── views.py
│   ├── testcases/               # TestCase, TestStep, archiving
│   │   ├── models.py
│   │   ├── services.py          # TestCaseService (atomic TC-KEY-NNN generation)
│   │   ├── filters.py
│   │   ├── serializers.py
│   │   └── views.py
│   ├── testsuites/              # TestSuite, SuiteTestCase M2M
│   │   ├── models.py
│   │   ├── serializers.py
│   │   └── views.py
│   ├── executions/              # TestRun, TestRunCase, pass rate calculation
│   │   ├── models.py
│   │   ├── services.py          # ExecutionService (run creation, result recording, stats)
│   │   ├── serializers.py
│   │   └── views.py
│   ├── defects/                 # Bug, BugComment, BugHistory, Attachment
│   │   ├── models.py
│   │   ├── services.py          # BugLifecycleService (state machine + audit trail)
│   │   ├── filters.py
│   │   ├── serializers.py
│   │   └── views.py
│   └── reports/                 # Dashboard metrics, run summaries, CSV/JSON export
│       ├── services.py
│       ├── serializers.py
│       └── views.py
├── templates/                   # Base HTML shells (Bootstrap 5)
│   ├── base.html
│   ├── auth/ (login.html, register.html)
│   ├── dashboard.html
│   ├── projects.html
│   ├── testcases.html
│   ├── testsuites.html
│   ├── executions.html
│   └── bugs.html
├── static/
│   ├── css/app.css
│   └── js/
│       ├── api.js               # Fetch wrapper + JWT auto-refresh
│       ├── auth.js
│       ├── dashboard.js
│       ├── projects.js
│       ├── testcases.js
│       ├── executions.js
│       └── bugs.js
├── tests/                       # Pytest test suite (unit + API integration)
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
└── manage.py
```

---

## 2. Backend Component & Service Design

### 2.1 Authentication & RBAC (`apps.accounts`)
- **Custom User Model**: `User(AbstractBaseUser, PermissionsMixin)` using `email` as `USERNAME_FIELD`, `role` FK to `Role`, and `is_active` for soft deactivation.
- **Role Enum**: `ADMIN`, `PROJECT_MANAGER`, `QA_ENGINEER`, `DEVELOPER`.
- **DRF Permission Classes**:
  - `IsAdmin`: `request.user.role.code == "ADMIN"`
  - `IsProjectManager`: `request.user.role.code in ("ADMIN", "PROJECT_MANAGER")`
  - `IsQAEngineer`: `request.user.role.code in ("ADMIN", "QA_ENGINEER")`
  - `IsDeveloper`: `request.user.role.code in ("ADMIN", "DEVELOPER")`
  - `IsProjectMember`: Object-level check verifying `ProjectMember.objects.filter(project=obj_project, user=request.user).exists()` (bypassed for `ADMIN`).

### 2.2 Atomic Business ID Generation (`apps.projects.services`)
To guarantee collision-free IDs like `TC-ECOM-001` and `BUG-ECOM-001` under concurrent requests:
```python
class ProjectCounterService:
    @staticmethod
    @transaction.atomic
    def next_test_case_code(project_id: int) -> str:
        project = Project.objects.select_for_update().get(pk=project_id)
        project.last_tc_seq += 1
        project.save(update_fields=["last_tc_seq"])
        return f"TC-{project.key}-{project.last_tc_seq:03d}"

    @staticmethod
    @transaction.atomic
    def next_bug_code(project_id: int) -> str:
        project = Project.objects.select_for_update().get(pk=project_id)
        project.last_bug_seq += 1
        project.save(update_fields=["last_bug_seq"])
        return f"BUG-{project.key}-{project.last_bug_seq:03d}"
```

### 2.3 Test Execution Service (`apps.executions.services`)
- **`create_test_run(project, name, release_version, suite_id=None, test_case_ids=None, assigned_to=None, created_by=None)`**:
  - Executes inside `@transaction.atomic`.
  - Resolves test cases from `suite_id` (if provided) and/or `test_case_ids`, excluding archived test cases.
  - Bulk-creates `TestRunCase` records with `status="NOT_EXECUTED"` and snapshots `test_case_title_snapshot` and `expected_result_snapshot` so future edits to the `TestCase` never alter historical run context.
- **`record_execution_result(run_case_id, status, actual_result, comment, executed_by)`**:
  - Validates `status` in `{"PASS", "FAIL", "BLOCKED", "NOT_EXECUTED"}`.
  - Updates `executed_by`, `executed_at = timezone.now()`, `actual_result`, and `comment`.
- **`get_run_statistics(test_run_id)`**:
  - Uses PostgreSQL conditional aggregation (`Count("id", filter=Q(status=...))`) in a single query to return `{total, passed, failed, blocked, not_executed, pass_rate}`.
  - `pass_rate = round((passed / total) * 100, 2) if total > 0 else 0.0`.

### 2.4 Bug Lifecycle State Machine (`apps.defects.services`)
Allowed transitions are strictly validated by `BugLifecycleService`:

```python
ALLOWED_TRANSITIONS = {
    "OPEN":         {"ASSIGNED", "IN_PROGRESS"},
    "ASSIGNED":     {"IN_PROGRESS"},
    "IN_PROGRESS":  {"RESOLVED"},
    "RESOLVED":     {"READY_FOR_QA"},
    "READY_FOR_QA": {"VERIFIED", "REOPENED"},
    "REOPENED":     {"IN_PROGRESS", "ASSIGNED"},
    "VERIFIED":     {"CLOSED", "REOPENED"},
    "CLOSED":       {"REOPENED"},
}

ROLE_TRANSITION_PERMISSIONS = {
    "DEVELOPER":       {"IN_PROGRESS", "RESOLVED", "READY_FOR_QA"},
    "QA_ENGINEER":     {"VERIFIED", "CLOSED", "REOPENED"},
    "PROJECT_MANAGER": {"ASSIGNED", "CLOSED", "REOPENED"},
    "ADMIN":           {"OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "READY_FOR_QA", "VERIFIED", "CLOSED", "REOPENED"},
}
```
Every transition runs inside `@transaction.atomic`:
1. Validates current status → target status in `ALLOWED_TRANSITIONS`.
2. Validates `user.role.code` is permitted for target status.
3. Updates `bug.status` (and `resolved_at` / `closed_at` timestamps if applicable).
4. Inserts an immutable `BugHistory(bug=bug, changed_by=user, field_name="status", old_value=..., new_value=..., note=...)`.

---

## 3. REST API Design (`/api/v1/`)

### 3.1 Standard Conventions
- **Authentication**: `Authorization: Bearer <access_token>`
- **Pagination**: `?page=1&page_size=25` → `{ "count": 100, "next": "...", "previous": "...", "results": [...] }`
- **Error Format**:
  ```json
  {
    "error": {
      "code": "INVALID_STATE_TRANSITION",
      "message": "Cannot transition bug from OPEN to CLOSED directly.",
      "details": {}
    }
  }
  ```

### 3.2 Endpoint Catalog

#### Module 1: Auth & Users (`/api/v1/auth/`, `/api/v1/users/`)
| Method | Endpoint | Description | Roles |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register/` | Register new user | Public |
| `POST` | `/auth/login/` | Obtain JWT access & refresh tokens + user profile | Public |
| `POST` | `/auth/token/refresh/` | Refresh access token | Authenticated |
| `POST` | `/auth/logout/` | Blacklist refresh token | Authenticated |
| `POST` | `/auth/password-reset/` | Request password reset email/token | Public |
| `POST` | `/auth/password-reset/confirm/` | Confirm password reset | Public |
| `GET/POST` | `/users/` | List users / Create user | Admin |
| `GET/PATCH/DELETE` | `/users/{id}/` | Retrieve / Update / Deactivate user | Admin (or self for `GET`) |

#### Module 2: Projects (`/api/v1/projects/`)
| Method | Endpoint | Description | Roles |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/projects/` | List assigned projects / Create project | Authenticated (Create: Admin, PM) |
| `GET/PATCH/DELETE` | `/projects/{id}/` | Project detail / Update / Archive | Member (Write: Admin, PM) |
| `GET/POST` | `/projects/{id}/members/` | List or add project members | Member (Write: Admin, PM) |
| `DELETE` | `/projects/{id}/members/{user_id}/` | Remove member from project | Admin, PM |

#### Module 3 & 4: Test Cases & Suites (`/api/v1/projects/{project_id}/...`)
| Method | Endpoint | Description | Roles |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/projects/{pid}/test-cases/` | List (filter by `module`, `priority`, `type`, `is_archived`, `search`) / Create test case with nested steps | Member (Write: Admin, QA) |
| `GET/PATCH/DELETE` | `/test-cases/{id}/` | Detail / Update (creates steps cleanly) / Archive | Member (Write: Admin, QA) |
| `GET` | `/test-cases/{id}/history/` | View past execution records for this test case | Member |
| `GET/POST` | `/projects/{pid}/test-suites/` | List / Create test suite | Member (Write: Admin, QA) |
| `GET/PATCH/DELETE` | `/test-suites/{id}/` | Suite detail / Update / Delete | Member (Write: Admin, QA) |
| `POST/DELETE` | `/test-suites/{id}/cases/` | Add or remove test case IDs in a suite | Admin, QA |

#### Module 5: Test Executions (`/api/v1/...`)
| Method | Endpoint | Description | Roles |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/projects/{pid}/test-runs/` | List runs / Create test run from suite or case IDs | Member (Write: Admin, PM, QA) |
| `GET/PATCH` | `/test-runs/{id}/` | Run detail + aggregated stats (`pass_rate`, counts) | Member |
| `GET` | `/test-runs/{id}/cases/` | List `TestRunCase` items in the run | Member |
| `PATCH` | `/test-run-cases/{id}/` | Record `PASS`/`FAIL`/`BLOCKED`, `actual_result`, `comment` | Admin, QA |
| `POST` | `/test-run-cases/{id}/attachments/` | Upload execution screenshot/log | Admin, QA |

#### Module 6: Bugs / Defects (`/api/v1/...`)
| Method | Endpoint | Description | Roles |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/projects/{pid}/bugs/` | List bugs (filter by `status`, `severity`, `priority`, `assigned_to`, `search`) / Create bug | Member (Create: Admin, QA) |
| `GET/PATCH` | `/bugs/{id}/` | Bug detail / Update fields (title, severity, assignee) | Member |
| `POST` | `/bugs/{id}/transition/` | Execute state transition (`target_status`, `note`) | Role-based per state machine |
| `GET/POST` | `/bugs/{id}/comments/` | List / Add investigation or retest comments | Member |
| `POST` | `/bugs/{id}/attachments/` | Upload screenshot/log | Member |
| `GET` | `/bugs/{id}/history/` | Audit log of all status/assignee changes | Member |

#### Module 7: Dashboard & Reports (`/api/v1/reports/`)
| Method | Endpoint | Description | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/reports/dashboard/` | Global/project-filtered KPIs (active projects, total cases, pass/fail, open/closed bugs, severity breakdown) | Authenticated |
| `GET` | `/reports/test-runs/{id}/` | Detailed run report (filterable by status) | Member |
| `GET` | `/reports/projects/{pid}/progress/` | Project-wise execution trend & defect summary | Member |

### 3.3 Key Request / Response Payloads

**Create Test Case (`POST /api/v1/projects/1/test-cases/`)**
```json
{
  "title": "Verify login with valid credentials",
  "module": "Authentication",
  "priority": "HIGH",
  "test_type": "FUNCTIONAL",
  "preconditions": "Active user account exists.",
  "expected_result": "User logs in and navigates to dashboard.",
  "steps": [
    { "step_number": 1, "action": "Open login page", "expected_result": "Login form renders" },
    { "step_number": 2, "action": "Enter valid email & password and click Login", "expected_result": "JWT issued & dashboard loads" }
  ]
}
```

**Record Test Execution (`PATCH /api/v1/test-run-cases/42/`)**
```json
{
  "status": "FAIL",
  "actual_result": "Application displays 500 Internal Server Error.",
  "comment": "Reproduced on Chrome 120 against v2.1.0"
}
```

**Create Bug from Failed Execution (`POST /api/v1/projects/1/bugs/`)**
```json
{
  "title": "Login fails with valid credentials",
  "description": "500 error returned on /auth/login/",
  "steps_to_reproduce": "1. Open login\n2. Enter valid credentials\n3. Click Login",
  "expected_behavior": "User logs in",
  "actual_behavior": "500 Internal Server Error",
  "severity": "CRITICAL",
  "priority": "HIGH",
  "assigned_to": 7,
  "test_run_case_ids": [42],
  "environment": "Staging v2.1.0"
}
```

---

## 4. Frontend JavaScript Architecture

- **`api.js` (`ApiClient`)**:
  - Centralized `fetch()` wrapper injecting `Authorization: Bearer <access_token>`.
  - Intercepts `401 Unauthorized` responses, calls `/api/v1/auth/token/refresh/` once (using a shared promise lock to prevent concurrent refresh storms), retries the original request, or redirects to `/login/` if refresh fails.
- **Role-Aware UI Rendering**:
  - On login, user profile & `role` are stored in `sessionStorage` / memory.
  - UI components conditionally hide/disable restricted controls (e.g., "Create Project" button hidden for QA/Dev; "Verify/Close" transition buttons shown only to QA/Admin) while backend RBAC remains the authoritative enforcement layer.
- **Interactive Modules**:
  - `dashboard.js`: Fetches `/api/v1/reports/dashboard/` and renders Chart.js Doughnut (Pass/Fail/Blocked) and Bar (Bug Severity Distribution) charts.
  - `executions.js`: Split-pane test runner UI allowing QA to step through `TestRunCase` items, mark `PASS`/`FAIL`/`BLOCKED`, upload screenshots via `FormData`, and click **"Report Bug"** directly from a failed execution (pre-filling `test_run_case_id`, title, and steps).
  - `bugs.js`: Filterable defect table + detail modal showing Bug History timeline, comments, and valid next-state action buttons.
