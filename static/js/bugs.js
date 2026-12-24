/**
 * Bugs & defects list controller.
 */
async function loadBugs(projectId, status = "") {
    if (!projectId) return;
    const query = status ? `?status=${status}` : "";
    const res = await ApiClient.request(`/projects/${projectId}/bugs/${query}`);
    if (!res.ok) return;
    const data = await res.json();
    const tbody = document.getElementById("bugsTableBody");
    tbody.innerHTML = "";
    (data.results || []).forEach((bug) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><code>${bug.bug_code}</code></td><td>${bug.title}</td><td>${bug.severity}</td><td>${bug.priority}</td><td><span class="badge bg-secondary">${bug.status}</span></td><td>${bug.assigned_to_name || "Unassigned"}</td>`;
        tbody.appendChild(tr);
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    if (!Auth.requireAuth()) return;
    const projSelect = document.getElementById("bugProjectSelect");
    const statusSelect = document.getElementById("bugStatusFilter");
    await Auth.populateProjectSelect(projSelect);
    if (projSelect.value) loadBugs(projSelect.value, statusSelect.value);
    projSelect.addEventListener("change", () => loadBugs(projSelect.value, statusSelect.value));
    statusSelect.addEventListener("change", () => loadBugs(projSelect.value, statusSelect.value));
});
