import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { Bug, DashboardReport, Project, TestCase, TestRun, TestRunCase, User } from "../types";

const BASE = "http://127.0.0.1:8000/api/v1";

export const mockUser: User = {
  id: 1,
  email: "qa@example.com",
  first_name: "Alice",
  last_name: "QA",
  full_name: "Alice QA",
  role: 3,
  role_code: "QA_ENGINEER",
  role_name: "QA Engineer",
  is_active: true,
  last_login: null,
  created_at: "2026-01-01T00:00:00Z",
};

export const mockAdminUser: User = {
  ...mockUser,
  id: 2,
  email: "admin@example.com",
  full_name: "Admin User",
  role: 1,
  role_code: "ADMIN",
  role_name: "Administrator",
};

const initialProjects: Project[] = [
  {
    id: 1,
    name: "E-commerce Platform",
    project_key: "ECOM",
    description: "Online shopping platform",
    status: "ACTIVE",
    start_date: null,
    end_date: null,
    manager: 2,
    manager_name: "Admin User",
    member_count: 3,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
  },
];

const initialCases: TestCase[] = [
  {
    id: 1,
    project: 1,
    test_case_code: "TC-ECOM-001",
    title: "Verify login with valid credentials",
    module: "Authentication",
    priority: "HIGH",
    test_type: "FUNCTIONAL",
    preconditions: "",
    expected_result: "User logs in",
    is_archived: false,
    steps: [],
    created_by: 1,
    created_by_name: "Alice QA",
    updated_by: null,
    updated_by_name: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const initialRuns: TestRun[] = [
  {
    id: 1,
    project: 1,
    test_suite: null,
    name: "Sprint 1 Regression",
    release_version: "v1.0.0",
    status: "IN_PROGRESS",
    assigned_to: 1,
    assigned_to_name: "Alice QA",
    created_by: 1,
    started_at: "2026-01-01T00:00:00Z",
    completed_at: null,
    created_at: "2026-01-01T00:00:00Z",
    stats: {
      total: 1,
      passed: 0,
      failed: 0,
      blocked: 0,
      not_executed: 1,
      pass_rate: 0,
    },
  },
];

const initialRunCases: TestRunCase[] = [
  {
    id: 10,
    test_run: 1,
    test_run_name: "Sprint 1 Regression",
    release_version: "v1.0.0",
    test_case: 1,
    test_case_code: "TC-ECOM-001",
    test_case_title_snapshot: "Verify login with valid credentials",
    expected_result_snapshot: "User logs in",
    status: "NOT_EXECUTED",
    actual_result: "",
    comment: "",
    executed_by: null,
    executed_by_name: null,
    executed_at: null,
  },
];

const initialBugs: Bug[] = [
  {
    id: 1,
    project: 1,
    bug_code: "BUG-ECOM-001",
    title: "Login returns 500 error",
    description: "",
    steps_to_reproduce: "1. Open login\n2. Submit",
    expected_behavior: "200 OK",
    actual_behavior: "500 Error",
    environment: "Staging",
    severity: "CRITICAL",
    priority: "HIGH",
    status: "READY_FOR_QA",
    reported_by: 1,
    reported_by_name: "Alice QA",
    assigned_to: 3,
    assigned_to_name: "Bob Dev",
    linked_test_run_case_ids: [10],
    resolved_at: null,
    closed_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

let bugCommentsStore: Array<{
  id: number;
  bug: number;
  author: number;
  author_name: string;
  body: string;
  created_at: string;
  updated_at: string;
}> = [];

export function resetMockStores() {
  bugCommentsStore = [];
}

export const handlers = [
  http.post(`${BASE}/auth/login/`, async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    if (body.password === "wrong") {
      return HttpResponse.json({ detail: "Invalid credentials." }, { status: 401 });
    }
    const user = body.email.includes("admin") ? mockAdminUser : mockUser;
    return HttpResponse.json({
      access: "mock-access-token",
      refresh: "mock-refresh-token",
      user,
    });
  }),

  http.post(`${BASE}/auth/register/`, async () => {
    return HttpResponse.json(mockUser, { status: 201 });
  }),

  http.post(`${BASE}/auth/logout/`, () => HttpResponse.json({ detail: "Logged out" })),

  http.get(`${BASE}/auth/me/`, () => HttpResponse.json(mockUser)),

  http.get(`${BASE}/reports/dashboard/`, () => {
    const report: DashboardReport = {
      active_projects: 1,
      total_test_cases: 1,
      passed_tests: 4,
      failed_tests: 1,
      blocked_tests: 0,
      not_executed_tests: 0,
      open_bugs: 1,
      closed_bugs: 2,
      bug_severity_distribution: { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 1 },
    };
    return HttpResponse.json(report);
  }),

  http.get(`${BASE}/projects/`, () =>
    HttpResponse.json({ count: initialProjects.length, next: null, previous: null, results: initialProjects }),
  ),

  http.post(`${BASE}/projects/`, async ({ request }) => {
    const body = (await request.json()) as { name: string; project_key: string; description?: string };
    const created: Project = {
      ...initialProjects[0],
      id: 2,
      name: body.name,
      project_key: body.project_key,
      description: body.description ?? "",
    };
    return HttpResponse.json(created, { status: 201 });
  }),

  http.delete(`${BASE}/projects/:id/`, () => new HttpResponse(null, { status: 204 })),

  http.get(`${BASE}/projects/:id/test-cases/`, () =>
    HttpResponse.json({ count: initialCases.length, next: null, previous: null, results: initialCases }),
  ),

  http.post(`${BASE}/projects/:id/test-cases/`, async ({ request }) => {
    const body = (await request.json()) as { title: string; module: string; expected_result: string };
    const created: TestCase = {
      ...initialCases[0],
      id: 2,
      test_case_code: "TC-ECOM-002",
      title: body.title,
      module: body.module,
      expected_result: body.expected_result,
    };
    return HttpResponse.json(created, { status: 201 });
  }),

  http.delete(`${BASE}/test-cases/:id/`, () => new HttpResponse(null, { status: 204 })),

  http.get(`${BASE}/projects/:id/test-runs/`, () =>
    HttpResponse.json({ count: initialRuns.length, next: null, previous: null, results: initialRuns }),
  ),

  http.post(`${BASE}/projects/:id/test-runs/`, async ({ request }) => {
    const body = (await request.json()) as { name: string };
    return HttpResponse.json({ ...initialRuns[0], id: 2, name: body.name }, { status: 201 });
  }),

  http.get(`${BASE}/test-runs/:id/cases/`, () =>
    HttpResponse.json({ count: initialRunCases.length, next: null, previous: null, results: initialRunCases }),
  ),

  http.patch(`${BASE}/test-run-cases/:id/`, async ({ request }) => {
    const body = (await request.json()) as { status: TestRunCase["status"] };
    return HttpResponse.json({ ...initialRunCases[0], status: body.status });
  }),

  http.get(`${BASE}/projects/:id/bugs/`, () =>
    HttpResponse.json({ count: initialBugs.length, next: null, previous: null, results: initialBugs }),
  ),

  http.post(`${BASE}/projects/:id/bugs/`, async ({ request }) => {
    const body = (await request.json()) as { title: string };
    return HttpResponse.json({ ...initialBugs[0], id: 2, bug_code: "BUG-ECOM-002", title: body.title }, { status: 201 });
  }),

  http.post(`${BASE}/bugs/:id/transition/`, async ({ request }) => {
    const body = (await request.json()) as { target_status: Bug["status"] };
    return HttpResponse.json({ ...initialBugs[0], status: body.target_status });
  }),

  http.get(`${BASE}/bugs/:id/comments/`, () =>
    HttpResponse.json({
      count: bugCommentsStore.length,
      next: null,
      previous: null,
      results: bugCommentsStore,
    }),
  ),

  http.post(`${BASE}/bugs/:id/comments/`, async ({ request }) => {
    const body = (await request.json()) as { body: string };
    const created = {
      id: bugCommentsStore.length + 1,
      bug: 1,
      author: 1,
      author_name: "Alice QA",
      body: body.body,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };
    bugCommentsStore.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get(`${BASE}/bugs/:id/history/`, () =>
    HttpResponse.json({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 1,
          bug: 1,
          changed_by: 1,
          changed_by_name: "Alice QA",
          field_name: "status",
          old_value: "",
          new_value: "READY_FOR_QA",
          note: "",
          changed_at: "2026-01-01T00:00:00Z",
        },
      ],
    }),
  ),
];

export const server = setupServer(...handlers);
