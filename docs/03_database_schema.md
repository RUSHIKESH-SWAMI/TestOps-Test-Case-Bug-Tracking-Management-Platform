# TestOps – PostgreSQL Database Schema Design

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigns"
    USERS ||--o{ PROJECTS : "manages"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    USERS ||--o{ PROJECT_MEMBERS : "joins"

    PROJECTS ||--o{ TEST_CASES : "contains"
    USERS ||--o{ TEST_CASES : "authors"
    TEST_CASES ||--o{ TEST_STEPS : "has"

    PROJECTS ||--o{ TEST_SUITES : "contains"
    TEST_SUITES ||--o{ SUITE_TEST_CASES : "groups"
    TEST_CASES ||--o{ SUITE_TEST_CASES : "belongs_to"

    PROJECTS ||--o{ TEST_RUNS : "runs"
    TEST_SUITES ||--o{ TEST_RUNS : "optionally_sources"
    TEST_RUNS ||--o{ TEST_RUN_CASES : "tracks"
    TEST_CASES ||--o{ TEST_RUN_CASES : "executed_as"

    PROJECTS ||--o{ BUGS : "tracks"
    USERS ||--o{ BUGS : "reports"
    USERS ||--o{ BUGS : "assigned_to"
    BUGS ||--o{ BUG_TEST_RUN_CASES : "linked_to"
    TEST_RUN_CASES ||--o{ BUG_TEST_RUN_CASES : "triggers"

    BUGS ||--o{ BUG_COMMENTS : "discusses"
    BUGS ||--o{ BUG_HISTORY : "audits"
    BUGS ||--o{ ATTACHMENTS : "attaches"
    TEST_RUN_CASES ||--o{ ATTACHMENTS : "attaches"
```

---

## 2. Schema Design Principles

1. **3rd Normal Form (3NF) + Controlled Snapshots**:
   - All entities are normalized.
   - `test_run_cases` stores `test_case_title_snapshot` and `expected_result_snapshot` at run creation time so historical execution results remain accurate even if the parent `test_cases` row is later edited or archived.
2. **Many-to-Many Resolution**:
   - `project_members` resolves `projects ↔ users`.
   - `suite_test_cases` resolves `test_suites ↔ test_cases` (with ordering).
   - `bug_test_run_cases` resolves `bugs ↔ test_run_cases`, satisfying *"One bug can be linked to one or more failed execution records"*.
3. **Atomic Business Keys**:
   - `projects.last_tc_seq` and `projects.last_bug_seq` are incremented inside a `SELECT ... FOR UPDATE` transaction to generate `TC-ECOM-001` and `BUG-ECOM-001` without race conditions.
4. **Strict Referential Integrity & Soft Archiving**:
   - Financial/audit-critical parents (`users`, `projects`, `test_cases`) use `ON DELETE RESTRICT` or soft archiving (`is_archived` / `is_active`), while owned child records (`test_steps`, `bug_comments`, `bug_history`) use `ON DELETE CASCADE`.

---

## 3. PostgreSQL DDL

### 3.1 Users & Roles

```sql
CREATE TABLE roles (
    id          BIGSERIAL PRIMARY KEY,
    code        VARCHAR(30) NOT NULL UNIQUE,  -- 'ADMIN', 'PROJECT_MANAGER', 'QA_ENGINEER', 'DEVELOPER'
    name        VARCHAR(60) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
    id           BIGSERIAL PRIMARY KEY,
    email        VARCHAR(255) NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,
    first_name   VARCHAR(100) NOT NULL,
    last_name    VARCHAR(100) NOT NULL,
    role_id      BIGINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    is_staff     BOOLEAN NOT NULL DEFAULT FALSE,
    is_superuser BOOLEAN NOT NULL DEFAULT FALSE,
    last_login   TIMESTAMPTZ NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role_active ON users (role_id, is_active);
```

### 3.2 Projects & Membership

```sql
CREATE TABLE projects (
    id           BIGSERIAL PRIMARY KEY,
    name         VARCHAR(150) NOT NULL,
    project_key  VARCHAR(15) NOT NULL UNIQUE,  -- e.g. 'ECOM'
    description  TEXT NOT NULL DEFAULT '',
    status       VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                 CHECK (status IN ('PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED')),
    start_date   DATE NULL,
    end_date     DATE NULL,
    manager_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    last_tc_seq  INTEGER NOT NULL DEFAULT 0,
    last_bug_seq INTEGER NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_project_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE TABLE project_members (
    id          BIGSERIAL PRIMARY KEY,
    project_id  BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_project_member UNIQUE (project_id, user_id)
);

CREATE INDEX idx_project_members_user ON project_members (user_id);
```

### 3.3 Test Cases & Steps

```sql
CREATE TABLE test_cases (
    id              BIGSERIAL PRIMARY KEY,
    project_id      BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    test_case_code  VARCHAR(30) NOT NULL UNIQUE,  -- e.g. 'TC-ECOM-001'
    title           VARCHAR(255) NOT NULL,
    module          VARCHAR(100) NOT NULL,        -- e.g. 'Authentication'
    priority        VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'
                    CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    test_type       VARCHAR(30) NOT NULL DEFAULT 'FUNCTIONAL'
                    CHECK (test_type IN ('FUNCTIONAL', 'REGRESSION', 'SMOKE', 'INTEGRATION', 'SECURITY', 'PERFORMANCE')),
    preconditions   TEXT NOT NULL DEFAULT '',
    expected_result TEXT NOT NULL,
    is_archived     BOOLEAN NOT NULL DEFAULT FALSE,
    created_by_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    updated_by_id   BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_test_cases_project_active ON test_cases (project_id, is_archived, module);

CREATE TABLE test_steps (
    id              BIGSERIAL PRIMARY KEY,
    test_case_id    BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
    step_number     INTEGER NOT NULL CHECK (step_number > 0),
    action          TEXT NOT NULL,
    expected_result TEXT NOT NULL DEFAULT '',
    CONSTRAINT uq_test_case_step_num UNIQUE (test_case_id, step_number)
);
```

### 3.4 Test Suites

```sql
CREATE TABLE test_suites (
    id            BIGSERIAL PRIMARY KEY,
    project_id    BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name          VARCHAR(150) NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    module        VARCHAR(100) NOT NULL DEFAULT '',
    created_by_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_suite_name_per_project UNIQUE (project_id, name)
);

CREATE TABLE suite_test_cases (
    id            BIGSERIAL PRIMARY KEY,
    test_suite_id BIGINT NOT NULL REFERENCES test_suites(id) ON DELETE CASCADE,
    test_case_id  BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    added_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_suite_test_case UNIQUE (test_suite_id, test_case_id)
);

CREATE INDEX idx_suite_test_cases_case ON suite_test_cases (test_case_id);
```

### 3.5 Test Runs & Execution History

```sql
CREATE TABLE test_runs (
    id              BIGSERIAL PRIMARY KEY,
    project_id      BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    test_suite_id   BIGINT NULL REFERENCES test_suites(id) ON DELETE SET NULL,
    name            VARCHAR(150) NOT NULL,
    release_version VARCHAR(50) NOT NULL DEFAULT '',  -- e.g. 'v2.1.0'
    status          VARCHAR(20) NOT NULL DEFAULT 'PLANNED'
                    CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED')),
    assigned_to_id  BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_by_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    started_at      TIMESTAMPTZ NULL,
    completed_at    TIMESTAMPTZ NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_test_runs_project_status ON test_runs (project_id, status);

CREATE TABLE test_run_cases (
    id                         BIGSERIAL PRIMARY KEY,
    test_run_id                BIGINT NOT NULL REFERENCES test_runs(id) ON DELETE CASCADE,
    test_case_id               BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE RESTRICT,
    test_case_title_snapshot   VARCHAR(255) NOT NULL,
    expected_result_snapshot   TEXT NOT NULL,
    status                     VARCHAR(20) NOT NULL DEFAULT 'NOT_EXECUTED'
                               CHECK (status IN ('NOT_EXECUTED', 'PASS', 'FAIL', 'BLOCKED')),
    actual_result              TEXT NOT NULL DEFAULT '',
    comment                    TEXT NOT NULL DEFAULT '',
    executed_by_id             BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    executed_at                TIMESTAMPTZ NULL,
    CONSTRAINT uq_run_case UNIQUE (test_run_id, test_case_id)
);

CREATE INDEX idx_run_cases_run_status ON test_run_cases (test_run_id, status);
CREATE INDEX idx_run_cases_case_history ON test_run_cases (test_case_id, executed_at DESC);
```

### 3.6 Bugs, Comments, History & Attachments

```sql
CREATE TABLE bugs (
    id                 BIGSERIAL PRIMARY KEY,
    project_id         BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    bug_code           VARCHAR(30) NOT NULL UNIQUE,  -- e.g. 'BUG-ECOM-001'
    title              VARCHAR(255) NOT NULL,
    description        TEXT NOT NULL DEFAULT '',
    steps_to_reproduce TEXT NOT NULL,
    expected_behavior  TEXT NOT NULL,
    actual_behavior    TEXT NOT NULL,
    environment        VARCHAR(100) NOT NULL DEFAULT '',
    severity           VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'
                       CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    priority           VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'
                       CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
    status             VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                       CHECK (status IN (
                           'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED',
                           'READY_FOR_QA', 'VERIFIED', 'CLOSED', 'REOPENED'
                       )),
    reported_by_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assigned_to_id     BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    resolved_at        TIMESTAMPTZ NULL,
    closed_at          TIMESTAMPTZ NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bugs_project_status_sev ON bugs (project_id, status, severity);
CREATE INDEX idx_bugs_assigned_open ON bugs (assigned_to_id, status)
    WHERE status NOT IN ('VERIFIED', 'CLOSED');

CREATE TABLE bug_test_run_cases (
    id               BIGSERIAL PRIMARY KEY,
    bug_id           BIGINT NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    test_run_case_id BIGINT NOT NULL REFERENCES test_run_cases(id) ON DELETE CASCADE,
    linked_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_bug_run_case UNIQUE (bug_id, test_run_case_id)
);

CREATE TABLE bug_comments (
    id         BIGSERIAL PRIMARY KEY,
    bug_id     BIGINT NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    author_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    body       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bug_comments_bug ON bug_comments (bug_id, created_at ASC);

CREATE TABLE bug_history (
    id            BIGSERIAL PRIMARY KEY,
    bug_id        BIGINT NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    changed_by_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    field_name    VARCHAR(50) NOT NULL,  -- e.g. 'status', 'assigned_to', 'severity'
    old_value     VARCHAR(255) NOT NULL DEFAULT '',
    new_value     VARCHAR(255) NOT NULL DEFAULT '',
    note          TEXT NOT NULL DEFAULT '',
    changed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bug_history_bug ON bug_history (bug_id, changed_at DESC);

CREATE TABLE attachments (
    id               BIGSERIAL PRIMARY KEY,
    bug_id           BIGINT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    test_run_case_id BIGINT NULL REFERENCES test_run_cases(id) ON DELETE CASCADE,
    file_path        VARCHAR(500) NOT NULL,
    original_name    VARCHAR(255) NOT NULL,
    mime_type        VARCHAR(100) NOT NULL,
    file_size_bytes  BIGINT NOT NULL CHECK (file_size_bytes > 0),
    uploaded_by_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    uploaded_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_attachment_parent CHECK (
        (bug_id IS NOT NULL AND test_run_case_id IS NULL) OR
        (bug_id IS NULL AND test_run_case_id IS NOT NULL)
    )
);
```

---

## 4. Key Analytical Queries

### 4.1 Test Run Pass Rate Summary
```sql
SELECT
    tr.id AS test_run_id,
    tr.name,
    COUNT(trc.id) AS total_cases,
    COUNT(trc.id) FILTER (WHERE trc.status = 'PASS') AS passed,
    COUNT(trc.id) FILTER (WHERE trc.status = 'FAIL') AS failed,
    COUNT(trc.id) FILTER (WHERE trc.status = 'BLOCKED') AS blocked,
    COUNT(trc.id) FILTER (WHERE trc.status = 'NOT_EXECUTED') AS not_executed,
    ROUND(
        COALESCE(
            COUNT(trc.id) FILTER (WHERE trc.status = 'PASS')::NUMERIC / NULLIF(COUNT(trc.id), 0) * 100,
            0
        ),
        2
    ) AS pass_rate_pct
FROM test_runs tr
LEFT JOIN test_run_cases trc ON trc.test_run_id = tr.id
WHERE tr.id = $1
GROUP BY tr.id, tr.name;
```

### 4.2 Bug Severity Distribution (Open Bugs per Project)
```sql
SELECT
    severity,
    COUNT(*) AS open_count
FROM bugs
WHERE project_id = $1
  AND status NOT IN ('VERIFIED', 'CLOSED')
GROUP BY severity;
```
