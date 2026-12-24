import { apiClient } from "./client";
import type { PaginatedResponse, TestCase, TestCasePriority, TestCaseType, TestStep } from "../types";

export interface CreateTestCasePayload {
  title: string;
  module: string;
  priority: TestCasePriority;
  test_type: TestCaseType;
  preconditions?: string;
  expected_result: string;
  steps?: TestStep[];
}

export const testCasesApi = {
  async listByProject(
    projectId: number,
    params?: { module?: string; priority?: string; search?: string; is_archived?: boolean },
  ): Promise<PaginatedResponse<TestCase>> {
    const { data } = await apiClient.get<PaginatedResponse<TestCase>>(
      `/projects/${projectId}/test-cases/`,
      { params },
    );
    return data;
  },

  async create(projectId: number, payload: CreateTestCasePayload): Promise<TestCase> {
    const { data } = await apiClient.post<TestCase>(`/projects/${projectId}/test-cases/`, payload);
    return data;
  },

  async archive(testCaseId: number): Promise<void> {
    await apiClient.delete(`/test-cases/${testCaseId}/`);
  },
};
