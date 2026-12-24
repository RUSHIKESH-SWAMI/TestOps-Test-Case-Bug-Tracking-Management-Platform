import { apiClient } from "./client";
import type { PaginatedResponse, Project, ProjectStatus } from "../types";

export interface CreateProjectPayload {
  name: string;
  project_key: string;
  description?: string;
  status?: ProjectStatus;
  start_date?: string | null;
  end_date?: string | null;
}

export const projectsApi = {
  async list(params?: { status?: string; search?: string }): Promise<PaginatedResponse<Project>> {
    const { data } = await apiClient.get<PaginatedResponse<Project>>("/projects/", { params });
    return data;
  },

  async create(payload: CreateProjectPayload): Promise<Project> {
    const { data } = await apiClient.post<Project>("/projects/", payload);
    return data;
  },

  async archive(projectId: number): Promise<void> {
    await apiClient.delete(`/projects/${projectId}/`);
  },
};
