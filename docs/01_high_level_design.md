# TestOps – High-Level Design (HLD)

## 1. System Overview

**TestOps** is a centralized, web-based Test Case & Bug Tracking Management Platform designed for small-to-medium software engineering teams. It unifies test authoring, test suite organization, test execution tracking, defect lifecycle management, and release quality reporting into a single system with strict role-based access control (RBAC) and immutable historical records.

### Core Design Goals
1. **Single Source of Truth**: Eliminate disconnected spreadsheets and chat threads by linking Projects → Test Cases → Test Runs → Executions → Bugs.
2. **Auditability & Immutability**: Preserve historical test execution results and bug state transitions across releases.
3. **Role-Based Security**: Enforce clear boundaries between Administrators, Project Managers, QA Engineers, and Developers.
4. **Modularity & Maintainability**: Structure the Django backend as a modular monolith with clean domain boundaries so future features (Redis caching, Celery async jobs, CI/CD JUnit import) plug in without rewrites.

---

## 2. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Bootstrap 5, Vanilla JavaScript (ES6+), Chart.js | Responsive UI, dynamic tables/forms, client-side state, charts, Fetch API |
| **API / Backend** | Python 3.11+, Django 5.x, Django REST Framework (DRF) | RESTful JSON APIs, business logic, RBAC, serialization, validation |
| **Authentication** | SimpleJWT (`djangorestframework-simplejwt`) | Stateless JWT access & refresh tokens |
| **Database** | PostgreSQL 15+ | Relational storage, ACID transactions, indexing, JSON/text search |
| **Testing** | Pytest, `pytest-django` | Unit, integration, and API permission tests |
| **Infrastructure** | Docker, Docker Compose, Gunicorn, Nginx | Containerized local/prod deployment, static & media serving |

---

## 3. High-Level System Architecture

TestOps follows a **Client–Server Modular Monolith** architecture. The JavaScript frontend communicates exclusively with the Django REST Framework backend over HTTPS/JSON using JWT bearer tokens.

```mermaid
flowchart TB
    subgraph Client["Client Tier (Browser)"]
        UI["HTML5 / Bootstrap 5 UI"]
        JS["Vanilla JS Modules (Fetch API, Chart.js)"]
        UI <--> JS
    end

    subgraph Edge["Reverse Proxy"]
        Nginx["Nginx (Static/Media & API Proxy)"]
    end

    subgraph App["Application Tier (Django + DRF / Gunicorn)"]
        Auth["accounts<br/>(Auth, JWT, Users, Roles)"]
        Proj["projects<br/>(Projects, Members, Counters)"]
        TC["testcases<br/>(Test Cases, Steps, Modules)"]
        TS["testsuites<br/>(Test Suites, Case Mapping)"]
        Exec["executions<br/>(Test Runs, Run Results)"]
        Def["defects<br/>(Bugs, Lifecycle, History)"]
        Rep["reports<br/>(Dashboard & Analytics)"]
    end

    subgraph Data["Data & Storage Tier"]
        PG[("PostgreSQL<br/>Primary Relational DB")]
        Media[("Local / S3 Media Storage<br/>Bug & Execution Attachments")]
    end

    JS -->|"HTTPS + JSON + JWT"| Nginx
    Nginx --> App
    App --> PG
    Exec --> Media
    Def --> Media
```

---

## 4. Domain Modules & Responsibilities

| Django App | Responsibility | Key Entities |
| :--- | :--- | :--- |
| `accounts` | User registration, login, password reset, JWT issuance/refresh, role assignment, admin user management. | `User`, `Role` |
| `projects` | Project creation, metadata, start/end dates, status, member assignment, atomic ID counters (`ECOM`). | `Project`, `ProjectMember` |
| `testcases` | Authoring test cases, ordered test steps, preconditions, expected results, module categorization, archiving. | `TestCase`, `TestStep` |
| `testsuites` | Grouping reusable test cases into functional or regression suites. | `TestSuite`, `SuiteTestCase` |
| `executions` | Creating test runs, assigning QA engineers, recording Pass/Fail/Blocked/Not Executed, computing pass rates. | `TestRun`, `TestRunCase` |
| `defects` | Defect reporting, linking to failed executions, developer assignment, status workflow, comments, attachments, audit history. | `Bug`, `BugComment`, `BugHistory`, `Attachment` |
| `reports` | Real-time aggregations for dashboards (active projects, pass/fail ratios, bug severity distribution, run reports). | Read-only SQL/ORM aggregations |

---

## 5. Role-Based Access Control (RBAC) Matrix

Access is enforced at two levels:
1. **Role-level permissions** (what action a user's global role permits).
2. **Object/Project-level permissions** (whether the user is assigned to the target project via `ProjectMember`).

| Capability | Administrator | Project Manager | QA Engineer | Developer |
| :--- | :---: | :---: | :---: | :---: |
| Manage Users & Roles | Full | — | — | — |
| Create / Archive Projects | Full | Full | — | — |
| Assign Project Members | Full | Full (own projects) | — | — |
| View Assigned Projects | All | Assigned | Assigned | Assigned |
| Create / Edit / Archive Test Cases | Full | Read | Full (assigned projects) | Read |
| Create / Edit Test Suites | Full | Read | Full (assigned projects) | Read |
| Create Test Runs & Execute Tests | Full | Create / Read | Full (assigned projects) | Read |
| Report Bugs & Retest/Verify/Close | Full | Read / Review | Full | Read |
| Update Assigned Bug Status & Resolution | Full | Read / Reassign | Retest transitions only | Assigned bugs (`In Progress`, `Resolved`, `Ready for QA`) |
| View Dashboards & Export Reports | All Projects | Assigned Projects | Assigned Projects | Assigned Projects |

---

## 6. Core End-to-End Workflows

### 6.1 Test Execution to Bug Resolution Workflow

```mermaid
sequenceDiagram
    actor QA as QA Engineer
    actor Dev as Developer
    participant API as Django REST API
    participant DB as PostgreSQL

    QA->>API: POST /api/v1/test-runs/ (suite_id, assignee)
    API->>DB: Insert TestRun + TestRunCases (status=NOT_EXECUTED)
    QA->>API: PATCH /api/v1/test-run-cases/{id}/ (status=FAIL, comment, screenshot)
    API->>DB: Update TestRunCase (immutable history preserved per run)
    QA->>API: POST /api/v1/bugs/ (test_run_case_id, severity, priority, assigned_to)
    API->>DB: Generate BUG-ECOM-001, Insert Bug (status=OPEN/ASSIGNED) + BugHistory
    Dev->>API: PATCH /api/v1/bugs/{id}/transition/ (status=IN_PROGRESS -> RESOLVED -> READY_FOR_QA)
    API->>DB: Validate state transition, Update Bug + Insert BugHistory
    QA->>API: Retest in new/same TestRun -> PATCH /api/v1/bugs/{id}/transition/
    alt Verification Passes
        API->>DB: Update Bug (status=VERIFIED -> CLOSED) + BugHistory
    else Verification Fails
        API->>DB: Update Bug (status=REOPENED) + BugHistory
    end
```

### 6.2 Bug Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> ASSIGNED: Assign Developer
    ASSIGNED --> IN_PROGRESS: Developer starts work
    IN_PROGRESS --> RESOLVED: Developer submits fix
    RESOLVED --> READY_FOR_QA: Ready for verification
    READY_FOR_QA --> VERIFIED: QA confirms fix
    VERIFIED --> CLOSED: Finalize closure
    READY_FOR_QA --> REOPENED: QA verification fails
    REOPENED --> IN_PROGRESS: Developer resumes fix
```

---

## 7. Non-Functional Architecture Decisions

- **Data Integrity**: Critical multi-step writes (e.g., generating `TC-ECOM-001`, creating a `TestRun` with 100 `TestRunCase` rows, transitioning a `Bug` and writing `BugHistory`) execute inside `django.db.transaction.atomic()`.
- **Historical Accuracy**: `TestRunCase` rows are never overwritten by future runs. Each `TestRun` creates fresh `TestRunCase` records and stores a lightweight snapshot of the test case title/steps at execution time.
- **Query Performance**: List endpoints use cursor/page-number pagination (default 25 items), `select_related` / `prefetch_related` to eliminate N+1 queries, and PostgreSQL indexes on foreign keys, status fields, and project keys.
- **Security**: Passwords hashed via Django's `Argon2` / `PBKDF2`; short-lived JWT access tokens (15–30 min) + refresh tokens (7 days); strict file upload validation (extension, MIME type, size limit) for attachments.
- **Future Extensibility (Phase 2 & 3)**:
  - **Redis**: Cache dashboard summary metrics (`reports` app) with short TTL or signal-based invalidation.
  - **Celery**: Offload email notifications on bug assignment and PDF/CSV report generation.
  - **OpenAPI/Swagger**: `drf-spectacular` for auto-generated interactive API documentation.
