/**
 * Test cases list and creation controller.
 */
async function loadTestCases(projectId) {
    if (!projectId) return;
    const res = await ApiClient.request(`/projects/${projectId}/test-cases/`);
    if (!res.ok) return;
    const data = await res.json();
    const tbody = document.getElementById("tcTableBody");
    tbody.innerHTML = "";
    (data.results || []).forEach((tc) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><code>${tc.test_case_code}</code></td><td>${tc.title}</td><td>${tc.module}</td><td>${tc.priority}</td><td>${tc.test_type}</td>`;
        tbody.appendChild(tr);
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    if (!Auth.requireAuth()) return;
    const select = document.getElementById("tcProjectSelect");
    const res = await ApiClient.request("/projects/");
    if (res.ok) {
        const data = await res.json();
        (data.results || []).forEach((p) => {
            const opt = document.createElement("option");
            opt.value = p.id;
            opt.textContent = `${p.project_key} – ${p.name}`;
            select.appendChild(opt);
        });
        if (select.value) loadTestCases(select.value);
    }
    select.addEventListener("change", () => loadTestCases(select.value));

    document.getElementById("tcForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const pid = select.value;
        const postRes = await ApiClient.request(`/projects/${pid}/test-cases/`, {
            method: "POST",
            body: JSON.stringify({
                title: document.getElementById("tcTitle").value,
                module: document.getElementById("tcModule").value,
                priority: document.getElementById("tcPriority").value,
                expected_result: document.getElementById("tcExpected").value,
            }),
        });
        if (postRes.ok) {
            bootstrap.Modal.getInstance(document.getElementById("tcModal")).hide();
            loadTestCases(pid);
        }
    });
});
