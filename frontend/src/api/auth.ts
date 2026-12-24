import { apiClient } from "./client";
import type { AuthTokens, User } from "../types";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  first_name: string;
  last_name: string;
  password: string;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthTokens> {
    const { data } = await apiClient.post<AuthTokens>("/auth/login/", payload);
    return data;
  },

  async register(payload: RegisterPayload): Promise<User> {
    const { data } = await apiClient.post<User>("/auth/register/", payload);
    return data;
  },

  async logout(refresh: string): Promise<void> {
    await apiClient.post("/auth/logout/", { refresh });
  },

  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>("/auth/me/");
    return data;
  },
};
