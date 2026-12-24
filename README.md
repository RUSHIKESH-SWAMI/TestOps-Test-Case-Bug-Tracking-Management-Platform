# TestOps – Test Case & Bug Tracking Management Platform

[![CI](https://github.com/RUSHIKESH-SWAMI/TestOps-Test-Case-Bug-Tracking-Management-Platform/actions/workflows/ci.yml/badge.svg)](https://github.com/RUSHIKESH-SWAMI/TestOps-Test-Case-Bug-Tracking-Management-Platform/actions/workflows/ci.yml)

**TestOps** is a centralized, role-based Test Case & Bug Tracking Management Platform built with Python, Django REST Framework, PostgreSQL, and a responsive React + TypeScript + Tailwind CSS v4 SPA. It replaces scattered spreadsheets and disconnected chat threads with an integrated SDLC workflow linking Projects, Test Cases, Test Suites, immutable Test Execution histories, and Defect Lifecycle tracking.

---

## Features

### User & QA/Developer Workflows
- **JWT Authentication & Session Management**: Register, sign in, refresh tokens automatically, log out (with refresh token blacklisting), and reset passwords.
- **Test Case Authoring**: Create, filter, search, and soft-archive test cases with ordered execution steps, priority, test type, and auto-generated project-scoped codes (`TC-ECOM-001`).
- **Test Suites**: Group and reuse test cases across functional, smoke, and regression suites.
- **Test Execution Runner**: Create test runs from suites or individual cases, record `PASS`, `FAIL`, `BLOCKED`, or `NOT_EXECUTED` results, upload screenshots/logs, and preserve immutable execution history across releases.
- **Defect Lifecycle Tracking**: Report bugs directly from failed test executions (`BUG-ECOM-001`), transition status through a role-enforced state machine, add investigation comments, attach logs, and inspect full audit history.
- **Real-Time Quality Dashboard**: View active projects, total test cases, pass/fail ratios, open/closed bugs, and severity breakdowns filterable by project.

### Admin & Project Manager Capabilities
- **RBAC User Management**: Administrators can create, filter, update roles, and soft-deactivate users (`ADMIN`, `PROJECT_MANAGER`, `QA_ENGINEER`, `DEVELOPER`).
- **Project & Team Governance**: Create and archive projects, enforce date constraints, assign project members, and monitor project-wise testing progress.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python 3.12, Django 5.1, Django REST Framework, SimpleJWT, `django-filter`, `drf-spectacular` |
| **Database** | PostgreSQL 16 (with `psycopg` 3, atomic transactions, check/unique constraints, partial indexes) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Axios, `lucide-react`, `react-hot-toast` |
| **Testing & Quality** | Pytest, `pytest-django`, `pytest-cov`, Vitest, React Testing Library, `user-event`, MSW, ESLint, Prettier |
| **Infrastructure** | Docker, Docker Compose, Gunicorn, GitHub Actions CI |

---

## Architecture & Folder Structure

TestOps follows a **Modular Monolith** backend paired with a **layered SPA** frontend.

```text
.
├── config/                     # Django settings (base, local, production, test) & root URLs
├── apps/
│   ├── accounts/               # Custom email User, Role, JWT auth, RBAC permissions, seed_demo
│   ├── projects/               # Project, ProjectMember, atomic ID counters (ProjectCounterService)
│   ├── testcases/              # TestCase, TestStep, TestCaseService, filtering
│   ├── testsuites/             # TestSuite, SuiteTestCase many-to-many reuse
│   ├── executions/             # TestRun, TestRunCase snapshots, ExecutionService
│   ├── defects/                # Bug, BugLifecycleService state machine, comments, history, attachments
│   └── reports/                # Dashboard KPIs, run summaries, project progress aggregations
├── frontend/
│   └── src/
│       ├── api/                # Axios client (JWT interceptor + refresh queue) & resource modules
│       ├── components/         # Accessible UI primitives (Modal, Input, Button, Navbar) & feature modals
│       ├── context/            # AuthContext & provider
│       ├── hooks/              # Custom hooks (useAuth, useProjects)
│       ├── pages/              # Responsive route views (Dashboard, Projects, TestCases, Executions, Bugs)
│       ├── test/               # Vitest setup, MSW handlers, renderWithProviders, behaviour tests
│       ├── types/              # Shared TypeScript domain interfaces
│       └── utils/              # Error parsing & formatting helpers
├── scripts/                    # Standalone Playwright screenshot capture script
├── tests/                      # Pytest unit & integration test suite
└── docs/                       # HLD, LLD, DB Schema, screenshots, and plain-text test reports
```

### Why This Structure?
- **Single Responsibility & Thin Views**: HTTP views/controllers only handle request parsing and permission checks; business rules (`TestCaseService`, `ExecutionService`, `BugLifecycleService`, `ProjectCounterService`) live in isolated service modules that are straightforward to unit-test.
- **Dependency Inversion on Frontend**: Presentational components never call `axios` or `fetch` directly; they consume typed `api/` modules and custom hooks, making MSW mocking and UI testing deterministic.

---

## Database Schema

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigns"
    USERS ||--o{ PROJECTS : "manages"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    USERS ||--o{ PROJECT_MEMBERS : "joins"

    PROJECTS ||--o{ TEST_CASES : "contains"
    TEST_CASES ||--o{ TEST_STEPS : "has"
    PROJECTS ||--o{ TEST_SUITES : "contains"
    TEST_SUITES ||--o{ SUITE_TEST_CASES : "groups"
    TEST_CASES ||--o{ SUITE_TEST_CASES : "reused_in"

    PROJECTS ||--o{ TEST_RUNS : "runs"
    TEST_RUNS ||--o{ TEST_RUN_CASES : "tracks"
    TEST_CASES ||--o{ TEST_RUN_CASES : "executed_as"

    PROJECTS ||--o{ BUGS : "tracks"
    BUGS ||--o{ BUG_TEST_RUN_CASES : "linked_to"
    TEST_RUN_CASES ||--o{ BUG_TEST_RUN_CASES : "triggers"
    BUGS ||--o{ BUG_COMMENTS : "discusses"
    BUGS ||--o{ BUG_HISTORY : "audits"
    BUGS ||--o{ ATTACHMENTS : "attaches"
    TEST_RUN_CASES ||--o{ ATTACHMENTS : "attaches"
```

---

## API Endpoints

All API endpoints are prefixed with `/api/v1/` (interactive OpenAPI docs available at `/api/docs/`).

| Method | Path | Auth | Role / Access | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register/` | Public | Any | Register a new user (defaults to `QA_ENGINEER`) |
| `POST` | `/auth/login/` | Public | Any | Obtain JWT access + refresh tokens and user profile |
| `POST` | `/auth/token/refresh/` | Public | Refresh token | Rotate/refresh JWT access token |
| `POST` | `/auth/logout/` | JWT | Authenticated | Blacklist refresh token |
| `GET/PATCH` | `/auth/me/` | JWT | Authenticated | Retrieve or update current user profile |
| `GET/POST/DELETE` | `/users/` | JWT | `ADMIN` | List, create, or soft-deactivate users |
| `GET/POST` | `/projects/` | JWT | Member (`POST`: `ADMIN`, `PROJECT_MANAGER`) | List assigned projects or create a project |
| `GET/POST/DELETE` | `/projects/{id}/members/` | JWT | `ADMIN`, `PROJECT_MANAGER` | List, add, or remove project members |
| `GET/POST` | `/projects/{pid}/test-cases/` | JWT | Member (`POST`: `ADMIN`, `QA_ENGINEER`) | List/filter or create test cases with nested steps |
| `GET/PATCH/DELETE` | `/test-cases/{id}/` | JWT | Member (`Write`: `ADMIN`, `QA_ENGINEER`) | Retrieve, update steps, or soft-archive test case |
| `GET/POST` | `/projects/{pid}/test-suites/` | JWT | Member (`POST`: `ADMIN`, `QA_ENGINEER`) | List or create test suites |
| `POST/DELETE` | `/test-suites/{id}/cases/` | JWT | `ADMIN`, `QA_ENGINEER` | Add or remove test cases in a suite |
| `GET/POST` | `/projects/{pid}/test-runs/` | JWT | Member (`POST`: `ADMIN`, `QA_ENGINEER`) | List or create test runs from suite/cases |
| `PATCH` | `/test-run-cases/{id}/` | JWT | `ADMIN`, `QA_ENGINEER` | Record `PASS`/`FAIL`/`BLOCKED` execution result |
| `GET` | `/test-cases/{id}/history/` | JWT | Project Member | View immutable execution history for a test case |
| `GET/POST` | `/projects/{pid}/bugs/` | JWT | Member (`POST`: `ADMIN`, `QA_ENGINEER`) | List/filter or report bugs linked to failed runs |
| `POST` | `/bugs/{id}/transition/` | JWT | Role-based state machine | Transition bug status & record `BugHistory` |
| `GET/POST` | `/bugs/{id}/comments/` | JWT | Project Member | List or post investigation comments |
| `GET` | `/bugs/{id}/history/` | JWT | Project Member | View immutable bug audit trail |
| `POST` | `/bugs/{id}/attachments/` | JWT | Project Member | Upload screenshot/log (max 10 MB) |
| `GET` | `/reports/dashboard/` | JWT | Authenticated | Real-time KPIs filterable by `project_id` and date |
| `GET` | `/reports/test-runs/{id}/` | JWT | Project Member | Detailed test run report & pass rate |
| `GET` | `/reports/projects/{pid}/progress/` | JWT | Project Member | Project-wise execution & defect summary |

### Example Request & Response

**Record Test Execution (`PATCH /api/v1/test-run-cases/10/`)**
```json
{
  "status": "FAIL",
  "actual_result": "500 Internal Server Error on /api/checkout/promo",
  "comment": "Reproduced on staging v2.1.0"
}
```

**Transition Bug Status (`POST /api/v1/bugs/1/transition/`)**
```json
{
  "target_status": "READY_FOR_QA",
  "note": "Fixed null check in PromoCodeService; deployed to staging."
}
```

---

## Business Rules & Enforcement

1. **Collision-Free Business IDs (`TC-ECOM-001`, `BUG-ECOM-001`)**: `ProjectCounterService` wraps sequence increments (`last_tc_seq`, `last_bug_seq`) inside `@transaction.atomic` with `select_for_update()` row-level locking to prevent race conditions under concurrent requests.
2. **Immutable Execution History**: `TestRunCase` rows are never overwritten by subsequent runs and store `test_case_title_snapshot` and `expected_result_snapshot` at run creation time so later edits to a `TestCase` never corrupt historical reports.
3. **Bug Lifecycle State Machine**: `BugLifecycleService.transition_status()` validates both the allowed state graph (`OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → READY_FOR_QA → VERIFIED → CLOSED` / `REOPENED`) and role-level transition permissions (`DEVELOPER` cannot verify/close; `QA_ENGINEER` cannot mark `IN_PROGRESS`), writing an immutable `BugHistory` row inside the same atomic transaction.
4. **Two-Tier RBAC + Project Isolation**: Global roles (`ADMIN`, `PROJECT_MANAGER`, `QA_ENGINEER`, `DEVELOPER`) are combined with `get_project_for_member()` / `IsProjectMember` object-level checks so users only see projects they belong to.
5. **Soft Archiving & Upload Guards**: Users, projects, and test cases are soft-archived (`is_active=False` / `status='ARCHIVED'` / `is_archived=True`) to preserve referential integrity, and attachments enforce a 10 MB limit plus a DB `CheckConstraint` (`chk_attachment_parent`) ensuring each file belongs to either a `Bug` or a `TestRunCase`.

---

## Assumptions & Design Decisions

- **Modular Monolith over Microservices**: Django apps share ACID transactions across projects, test runs, and defect history without distributed transaction overhead, while keeping domain boundaries clean.
- **Public Registration Least Privilege**: Self-registration (`POST /api/v1/auth/register/`) always assigns `QA_ENGINEER`; elevated roles (`ADMIN`, `PROJECT_MANAGER`) are provisioned by an Administrator.
- **Decoupled SPA + DRF API**: The React + TypeScript SPA communicates exclusively via `/api/v1/` with automatic JWT refresh queueing on `401` responses.

---

## Local Setup

### Prerequisites
- Python 3.12+
- Node.js 20+ & npm
- PostgreSQL 15+ (or Docker & Docker Compose)

### 1. Database Setup (PostgreSQL)
```bash
sudo -u postgres psql -c "CREATE USER testops_user WITH PASSWORD 'testops_pass' CREATEDB;" && sudo -u postgres psql -c "CREATE DATABASE testops_db OWNER testops_user;"
```

### 2. Backend Setup
```bash
git clone https://github.com/RUSHIKESH-SWAMI/TestOps-Test-Case-Bug-Tracking-Management-Platform.git
cd TestOps-Test-Case-Bug-Tracking-Management-Platform

cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

### 3. Frontend Setup (New Terminal)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open **http://localhost:5173** in your browser (API docs at **http://127.0.0.1:8000/api/docs/**).

---

## Demo Credentials

After running `python manage.py seed_demo`, you can sign in with any role:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@testops.dev` | `DemoPass123!` |
| **Project Manager** | `pm@testops.dev` | `DemoPass123!` |
| **QA Engineer** | `qa@testops.dev` | `DemoPass123!` |
| **Developer** | `dev@testops.dev` | `DemoPass123!` |

---

## Running Tests

### Backend (Pytest + Coverage)
```bash
source .venv/bin/activate
pytest --cov=apps --cov-report=term-missing
```

### Frontend (ESLint, Vitest + Coverage, TypeScript + Vite Build)
```bash
cd frontend
npm run lint
npm run test:coverage
npm run build
```

---

## Continuous Integration

The GitHub Actions workflow ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every push and pull request to `main`:
1. **Backend Job**: Installs Python 3.12 dependencies and runs `pytest --cov=apps --cov-report=term-missing`.
2. **Frontend Job**: Installs Node 20 dependencies (`npm ci`), runs `npm run lint` (`--max-warnings 0`), executes `npm run test:coverage` (Vitest + RTL + MSW), and verifies `npm run build` (`tsc -b && vite build`).

---

## Screenshots

![Login Page](docs/screenshots/01-login.png)
*Login page with clean form hierarchy and registration link.*

![Login Validation Error](docs/screenshots/02-login-validation-error.png)
*Inline backend error alert displayed on invalid login credentials.*

![Register Page](docs/screenshots/03-register.png)
*Self-registration page creating a new QA Engineer account.*

![Dashboard Desktop](docs/screenshots/04-dashboard-desktop.png)
*Main Quality Dashboard showing real-time KPIs, execution pass rate, and bug severity breakdown.*

![Dashboard Filtered](docs/screenshots/05-dashboard-filtered.png)
*Quality Dashboard filtered to the E-commerce Platform (`ECOM`) project.*

![Projects Admin View](docs/screenshots/06-projects-admin.png)
*Projects management view with project keys, status badges, member counts, and archive actions.*

![Create Project Modal](docs/screenshots/07-create-project-modal.png)
*Accessible Create Project modal supporting keyboard `Esc`-to-close and focus management.*

![Archive Confirm Dialog](docs/screenshots/08-archive-confirm-dialog.png)
*Confirmation dialog before soft-archiving a project.*

![Test Cases View](docs/screenshots/09-test-cases.png)
*Test Cases view with project selector, priority filter, search input, and project-scoped codes.*

![Executions Runner](docs/screenshots/10-executions-runner.png)
*Test Executions runner displaying run pass rates, execution controls, and Report Bug shortcut on failures.*

![Bugs Detail Modal](docs/screenshots/11-bugs-detail-modal.png)
*Bugs & Defects view with the Bug Detail modal showing role-based workflow transitions, comments, and audit history.*

![Mobile Responsive Dashboard](docs/screenshots/12-dashboard-mobile.png)
*Mobile-first responsive layout at 375px width with collapsible hamburger navigation.*

---

## Test Report

[![CI](https://github.com/RUSHIKESH-SWAMI/TestOps-Test-Case-Bug-Tracking-Management-Platform/actions/workflows/ci.yml/badge.svg)](https://github.com/RUSHIKESH-SWAMI/TestOps-Test-Case-Bug-Tracking-Management-Platform/actions/workflows/ci.yml)

| Suite | Tests Passed | Coverage | Report File |
| :--- | :---: | :---: | :--- |
| **Backend (Pytest + DRF)** | 12 / 12 | 90% | [backend-test-report.txt](docs/test-report/backend-test-report.txt) |
| **Frontend (Vitest + RTL + MSW)** | 8 / 8 | 80.74% | [frontend-test-report.txt](docs/test-report/frontend-test-report.txt) |

---

## Future Improvements

- **Automated Test Ingestion**: Import JUnit XML / pytest JSON reports directly into `TestRunCase` records via CI webhooks.
- **Async Notifications & Caching**: Integrate Celery + Redis for bug assignment email alerts and cached dashboard aggregations.
- **Release Management**: Dedicated `Release` entity grouping multiple test runs and target bug-fix milestones.
