/**
 * Centralized API client for TestOps with JWT Bearer authentication
 * and automatic access token refresh.
 */
const ApiClient = {
    baseUrl: "/api/v1",

    getAccessToken() {
        return localStorage.getItem("access_token");
    },

    getRefreshToken() {
        return localStorage.getItem("refresh_token");
    },

    async request(endpoint, options = {}) {
        const headers = {
            ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
            ...(options.headers || {}),
        };

        const token = this.getAccessToken();
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        const response = await fetch(`${this.baseUrl}${endpoint}`, {
            ...options,
            headers,
        });

        if (response.status === 401 && this.getRefreshToken() && !options._retried) {
            const refreshed = await this.refreshToken();
            if (refreshed) {
                return this.request(endpoint, { ...options, _retried: true });
            }
            window.location.href = "/login/";
        }

        return response;
    },

    async refreshToken() {
        const refresh = this.getRefreshToken();
        if (!refresh) return false;

        const res = await fetch(`${this.baseUrl}/auth/token/refresh/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh }),
        });

        if (!res.ok) {
            localStorage.removeItem("access_token");
            localStorage.removeItem("refresh_token");
            return false;
        }

        const data = await res.json();
        localStorage.setItem("access_token", data.access);
        if (data.refresh) {
            localStorage.setItem("refresh_token", data.refresh);
        }
        return true;
    },
};
