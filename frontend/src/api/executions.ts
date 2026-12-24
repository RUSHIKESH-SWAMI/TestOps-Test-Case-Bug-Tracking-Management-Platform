import { apiClient } from "./client";
import type { ExecutionStatus, PaginatedResponse, TestRun, TestRunCase } from "../types";

export interface CreateTestRunPayload {
  name: string;
  release_version?: string;
  test_case_ids: number[];
}

export interface RecordExecutionPayload {
  status: ExecutionStatus;
  actual_result?: string;
  comment?: string;
}

export const executionsApi = {
  async listRuns(projectId: number): Promise<PaginatedResponse<TestRun>> {
    const { data } = await apiClient.get<PaginatedResponse<TestRun>>(
      `/projects/${projectId}/test-runs/`,
    );
    return data;
  },

  async createRun(projectId: number, payload: CreateTestRunPayload): Promise<TestRun> {
    const { data } = await apiClient.post<TestRun>(`/projects/${projectId}/test-runs/`, payload);
    return data;
  },

  async listRunCases(runId: number): Promise<PaginatedResponse<TestRunCase>> {
    const { data } = await apiClient.get<PaginatedResponse<TestRunCase>>(
      `/test-runs/${runId}/cases/`,
    );
    return data;
  },

  async recordResult(runCaseId: number, payload: RecordExecutionPayload): Promise<TestRunCase> {
    const { data } = await apiClient.patch<TestRunCase>(`/test-run-cases/${runCaseId}/`, payload);
    return data;
  },
};
