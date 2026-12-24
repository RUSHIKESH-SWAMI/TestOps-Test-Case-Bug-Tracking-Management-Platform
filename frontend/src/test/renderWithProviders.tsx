import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AppRoutes } from "../App";
import { TOKEN_STORAGE } from "../api/client";
import { AuthProvider } from "../context/AuthContext";
import type { User } from "../types";
import { mockUser } from "./handlers";

interface RenderOptions {
  route?: string;
  user?: User | null;
}

export function renderWithProviders({ route = "/", user = mockUser }: RenderOptions = {}) {
  if (user) {
    localStorage.setItem(TOKEN_STORAGE.ACCESS, "mock-access-token");
    localStorage.setItem(TOKEN_STORAGE.REFRESH, "mock-refresh-token");
    localStorage.setItem(TOKEN_STORAGE.USER, JSON.stringify(user));
  } else {
    localStorage.clear();
  }

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
        <Toaster />
      </MemoryRouter>
    </AuthProvider>,
  );
}
