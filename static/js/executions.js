/**
 * Test runs and execution runner controller.
 */
async function loadRuns(projectId) {
    if (!projectId) return;
    const res = await ApiClient.request(`/projects/${projectId}/test-runs/`);
    if (!res.ok) return;
    const data = await res.json();
    const list = document.getElementById("runsList");
    list.innerHTML = "";
    (data.results || []).forEach((run) => {
        const li = document.createElement("li");
        li.className = "list-group-item list-group-item-action d-flex justify-content-between align-items-center";
        li.style.cursor = "pointer";
        li.innerHTML = `<span>${run.name}</span><span class="badge bg-secondary">${run.stats.pass_rate}%</span>`;
        li.onclick = () => loadRunCases(run.id, run.name);
        list.appendChild(li);
    });
}

async function loadRunCases(runId, runName) {
    document.getElementById("runDetailTitle").textContent = runName;
    const res = await ApiClient.request(`/test-runs/${runId}/cases/`);
    if (!res.ok) return;
    const data = await res.json();
    const tbody = document.getElementById("runCasesBody");
    tbody.innerHTML = "";
    (data.results || []).forEach((rc) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><code>${rc.test_case_code}</code></td>
            <td>${rc.test_case_title_snapshot}</td>
            <td><span class="badge bg-info text-dark">${rc.status}</span></td>
            <td>
                <button class="btn btn-success btn-sm" onclick="markRunCase(${runId}, '${runName}', ${rc.id}, 'PASS')">Pass</button>
                <button class="btn btn-danger btn-sm" onclick="markRunCase(${runId}, '${runName}', ${rc.id}, 'FAIL')">Fail</button>
                <button class="btn btn-warning btn-sm" onclick="markRunCase(${runId}, '${runName}', ${rc.id}, 'BLOCKED')">Block</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function markRunCase(runId, runName, rcId, status) {
    const res = await ApiClient.request(`/test-run-cases/${rcId}/`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
    });
    if (res.ok) {
        loadRunCases(runId, runName);
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    if (!Auth.requireAuth()) return;
    const select = document.getElementById("execProjectSelect");
    const res = await ApiClient.request("/projects/");
    if (res.ok) {
        const data = await res.json();
        (data.results || []).forEach((p) => {
            const opt = document.createElement("option");
            opt.value = p.id;
            opt.textContent = `${p.project_key} – ${p.name}`;
            select.appendChild(opt);
        });
        if (select.value) loadRuns(select.value);
    }
    select.addEventListener("change", () => loadRuns(select.value));
});
