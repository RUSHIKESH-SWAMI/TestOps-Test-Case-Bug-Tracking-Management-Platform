import { apiClient } from "./client";
import type { DashboardReport } from "../types";

export const reportsApi = {
  async getDashboard(projectId?: number): Promise<DashboardReport> {
    const params = projectId ? { project_id: projectId } : undefined;
    const { data } = await apiClient.get<DashboardReport>("/reports/dashboard/", { params });
    return data;
  },
};
