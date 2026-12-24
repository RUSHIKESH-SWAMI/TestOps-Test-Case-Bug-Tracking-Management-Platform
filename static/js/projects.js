/**
 * Projects list and creation controller.
 */
async function loadProjects() {
    if (!Auth.requireAuth()) return;
    const user = Auth.getUser();
    if (user && !["ADMIN", "PROJECT_MANAGER"].includes(user.role_code)) {
        document.getElementById("newProjectBtn")?.classList.add("d-none");
    }

    const res = await ApiClient.request("/projects/");
    if (!res.ok) return;
    const data = await res.json();
    const tbody = document.getElementById("projectsTableBody");
    tbody.innerHTML = "";
    (data.results || []).forEach((p) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><span class="badge bg-dark">${p.project_key}</span></td><td>${p.name}</td><td>${p.status}</td><td>${p.manager_name}</td><td>${p.member_count}</td>`;
        tbody.appendChild(tr);
    });
}

document.addEventListener("DOMContentLoaded", () => {
    loadProjects();
    document.getElementById("projectForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const res = await ApiClient.request("/projects/", {
            method: "POST",
            body: JSON.stringify({
                name: document.getElementById("projName").value,
                project_key: document.getElementById("projKey").value,
                description: document.getElementById("projDesc").value,
            }),
        });
        if (res.ok) {
            bootstrap.Modal.getInstance(document.getElementById("projectModal")).hide();
            loadProjects();
        }
    });
});
