import { useCallback, useEffect, useState, type ReactNode } from "react";
import { authApi, type LoginPayload, type RegisterPayload } from "../api/auth";
import { TOKEN_STORAGE } from "../api/client";
import type { User } from "../types";
import { AuthContext } from "./auth-context";

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE.USER);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readStoredUser());
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE.ACCESS) && !readStoredUser()),
  );

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE.ACCESS);
    if (!token || user) {
      return;
    }

    let cancelled = false;
    authApi
      .getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          localStorage.setItem(TOKEN_STORAGE.USER, JSON.stringify(me));
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_STORAGE.ACCESS);
          localStorage.removeItem(TOKEN_STORAGE.REFRESH);
          localStorage.removeItem(TOKEN_STORAGE.USER);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const login = useCallback(async (payload: LoginPayload) => {
    const data = await authApi.login(payload);
    localStorage.setItem(TOKEN_STORAGE.ACCESS, data.access);
    localStorage.setItem(TOKEN_STORAGE.REFRESH, data.refresh);
    localStorage.setItem(TOKEN_STORAGE.USER, JSON.stringify(data.user));
    setUser(data.user);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    await authApi.register(payload);
  }, []);

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem(TOKEN_STORAGE.REFRESH);
    if (refresh) {
      try {
        await authApi.logout(refresh);
      } catch {
        // Ignore network errors during logout cleanup
      }
    }
    localStorage.removeItem(TOKEN_STORAGE.ACCESS);
    localStorage.removeItem(TOKEN_STORAGE.REFRESH);
    localStorage.removeItem(TOKEN_STORAGE.USER);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
