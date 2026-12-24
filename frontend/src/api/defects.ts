import { apiClient } from "./client";
import type {
  Bug,
  BugComment,
  BugHistory,
  BugPriority,
  BugSeverity,
  BugStatus,
  PaginatedResponse,
} from "../types";

export interface CreateBugPayload {
  title: string;
  description?: string;
  steps_to_reproduce: string;
  expected_behavior: string;
  actual_behavior: string;
  environment?: string;
  severity: BugSeverity;
  priority: BugPriority;
  test_run_case_ids?: number[];
}

export const defectsApi = {
  async listByProject(
    projectId: number,
    params?: { status?: string; severity?: string; search?: string },
  ): Promise<PaginatedResponse<Bug>> {
    const { data } = await apiClient.get<PaginatedResponse<Bug>>(`/projects/${projectId}/bugs/`, {
      params,
    });
    return data;
  },

  async create(projectId: number, payload: CreateBugPayload): Promise<Bug> {
    const { data } = await apiClient.post<Bug>(`/projects/${projectId}/bugs/`, payload);
    return data;
  },

  async transition(bugId: number, target_status: BugStatus, note?: string): Promise<Bug> {
    const { data } = await apiClient.post<Bug>(`/bugs/${bugId}/transition/`, {
      target_status,
      note: note ?? "",
    });
    return data;
  },

  async listComments(bugId: number): Promise<PaginatedResponse<BugComment>> {
    const { data } = await apiClient.get<PaginatedResponse<BugComment>>(`/bugs/${bugId}/comments/`);
    return data;
  },

  async addComment(bugId: number, body: string): Promise<BugComment> {
    const { data } = await apiClient.post<BugComment>(`/bugs/${bugId}/comments/`, { body });
    return data;
  },

  async listHistory(bugId: number): Promise<PaginatedResponse<BugHistory>> {
    const { data } = await apiClient.get<PaginatedResponse<BugHistory>>(`/bugs/${bugId}/history/`);
    return data;
  },
};
