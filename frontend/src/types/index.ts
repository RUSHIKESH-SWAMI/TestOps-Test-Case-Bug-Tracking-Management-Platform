export type RoleCode = "ADMIN" | "PROJECT_MANAGER" | "QA_ENGINEER" | "DEVELOPER";

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: number;
  role_code: RoleCode;
  role_name: string;
  is_active: boolean;
  last_login: string | null;
  created_at: string;
}

export interface AuthTokens {
  access: string;
  refresh: string;
  user: User;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type ProjectStatus = "PLANNED" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "ARCHIVED";

export interface Project {
  id: number;
  name: string;
  project_key: string;
  description: string;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  manager: number;
  manager_name: string;
  member_count: number;
  created_at: string;
  updated_at: string;
}

export type TestCasePriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type TestCaseType =
  | "FUNCTIONAL"
  | "REGRESSION"
  | "SMOKE"
  | "INTEGRATION"
  | "SECURITY"
  | "PERFORMANCE";

export interface TestStep {
  id?: number;
  step_number: number;
  action: string;
  expected_result: string;
}

export interface TestCase {
  id: number;
  project: number;
  test_case_code: string;
  title: string;
  module: string;
  priority: TestCasePriority;
  test_type: TestCaseType;
  preconditions: string;
  expected_result: string;
  is_archived: boolean;
  steps: TestStep[];
  created_by: number;
  created_by_name: string;
  updated_by: number | null;
  updated_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface TestSuite {
  id: number;
  project: number;
  name: string;
  description: string;
  module: string;
  test_case_count: number;
  created_by: number;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export type TestRunStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED";
export type ExecutionStatus = "NOT_EXECUTED" | "PASS" | "FAIL" | "BLOCKED";

export interface TestRunStats {
  total: number;
  passed: number;
  failed: number;
  blocked: number;
  not_executed: number;
  pass_rate: number;
}

export interface TestRun {
  id: number;
  project: number;
  test_suite: number | null;
  name: string;
  release_version: string;
  status: TestRunStatus;
  assigned_to: number | null;
  assigned_to_name: string | null;
  created_by: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  stats: TestRunStats;
}

export interface TestRunCase {
  id: number;
  test_run: number;
  test_run_name: string;
  release_version: string;
  test_case: number;
  test_case_code: string;
  test_case_title_snapshot: string;
  expected_result_snapshot: string;
  status: ExecutionStatus;
  actual_result: string;
  comment: string;
  executed_by: number | null;
  executed_by_name: string | null;
  executed_at: string | null;
}

export type BugSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type BugPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type BugStatus =
  | "OPEN"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "READY_FOR_QA"
  | "VERIFIED"
  | "CLOSED"
  | "REOPENED";

export interface Bug {
  id: number;
  project: number;
  bug_code: string;
  title: string;
  description: string;
  steps_to_reproduce: string;
  expected_behavior: string;
  actual_behavior: string;
  environment: string;
  severity: BugSeverity;
  priority: BugPriority;
  status: BugStatus;
  reported_by: number;
  reported_by_name: string;
  assigned_to: number | null;
  assigned_to_name: string | null;
  linked_test_run_case_ids: number[];
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BugComment {
  id: number;
  bug: number;
  author: number;
  author_name: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface BugHistory {
  id: number;
  bug: number;
  changed_by: number;
  changed_by_name: string;
  field_name: string;
  old_value: string;
  new_value: string;
  note: string;
  changed_at: string;
}

export interface DashboardReport {
  active_projects: number;
  total_test_cases: number;
  passed_tests: number;
  failed_tests: number;
  blocked_tests: number;
  not_executed_tests: number;
  open_bugs: number;
  closed_bugs: number;
  bug_severity_distribution: Record<BugSeverity, number>;
}
