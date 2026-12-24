/**
 * Authentication and role-aware navbar helper.
 */
const Auth = {
    getUser() {
        const raw = localStorage.getItem("testops_user");
        return raw ? JSON.parse(raw) : null;
    },

    requireAuth() {
        if (!ApiClient.getAccessToken()) {
            window.location.href = "/login/";
            return false;
        }
        return true;
    },

    renderNavbar() {
        const user = this.getUser();
        const infoEl = document.getElementById("navUserInfo");
        const logoutBtn = document.getElementById("logoutBtn");
        if (user && infoEl && logoutBtn) {
            infoEl.textContent = `${user.full_name} (${user.role_code})`;
            logoutBtn.classList.remove("d-none");
        }
    },

    initLoginForm() {
        const form = document.getElementById("loginForm");
        const alertEl = document.getElementById("authAlert");
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            alertEl.classList.add("d-none");
            const res = await fetch("/api/v1/auth/login/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: document.getElementById("loginEmail").value,
                    password: document.getElementById("loginPassword").value,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                alertEl.textContent = data.detail || "Invalid credentials.";
                alertEl.classList.remove("d-none");
                return;
            }
            localStorage.setItem("access_token", data.access);
            localStorage.setItem("refresh_token", data.refresh);
            localStorage.setItem("testops_user", JSON.stringify(data.user));
            window.location.href = "/";
        });
    },

    initRegisterForm() {
        const form = document.getElementById("registerForm");
        const alertEl = document.getElementById("authAlert");
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            alertEl.classList.add("d-none");
            const res = await fetch("/api/v1/auth/register/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    first_name: document.getElementById("regFirst").value,
                    last_name: document.getElementById("regLast").value,
                    email: document.getElementById("regEmail").value,
                    password: document.getElementById("regPassword").value,
                }),
            });
            if (!res.ok) {
                const data = await res.json();
                alertEl.textContent = JSON.stringify(data);
                alertEl.classList.remove("d-none");
                return;
            }
            window.location.href = "/login/";
        });
    },

    async logout() {
        const refresh = ApiClient.getRefreshToken();
        if (refresh) {
            await ApiClient.request("/auth/logout/", {
                method: "POST",
                body: JSON.stringify({ refresh }),
            });
        }
        localStorage.clear();
        window.location.href = "/login/";
    },

    async populateProjectSelect(selectEl) {
        const res = await ApiClient.request("/projects/");
        if (!res.ok) return;
        const data = await res.json();
        (data.results || []).forEach((p) => {
            const opt = document.createElement("option");
            opt.value = p.id;
            opt.textContent = `${p.project_key} – ${p.name}`;
            selectEl.appendChild(opt);
        });
    },
};

document.addEventListener("DOMContentLoaded", () => Auth.renderNavbar());
