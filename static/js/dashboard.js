/**
 * Dashboard KPI & Chart.js rendering.
 */
let execChartInstance = null;
let bugChartInstance = null;

async function loadDashboard(projectId = "") {
    if (!Auth.requireAuth()) return;

    const query = projectId ? `?project_id=${projectId}` : "";
    const res = await ApiClient.request(`/reports/dashboard/${query}`);
    if (!res.ok) return;
    const data = await res.json();

    document.getElementById("kpiProjects").textContent = data.active_projects;
    document.getElementById("kpiCases").textContent = data.total_test_cases;
    document.getElementById("kpiPassed").textContent = data.passed_tests;
    document.getElementById("kpiFailed").textContent = data.failed_tests;
    document.getElementById("kpiOpenBugs").textContent = data.open_bugs;
    document.getElementById("kpiClosedBugs").textContent = data.closed_bugs;

    const execCtx = document.getElementById("execChart");
    if (execChartInstance) execChartInstance.destroy();
    execChartInstance = new Chart(execCtx, {
        type: "doughnut",
        data: {
            labels: ["Passed", "Failed", "Blocked", "Not Executed"],
            datasets: [{
                data: [data.passed_tests, data.failed_tests, data.blocked_tests, data.not_executed_tests],
                backgroundColor: ["#198754", "#dc3545", "#ffc107", "#6c757d"],
            }],
        },
    });

    const sev = data.bug_severity_distribution;
    const bugCtx = document.getElementById("bugChart");
    if (bugChartInstance) bugChartInstance.destroy();
    bugChartInstance = new Chart(bugCtx, {
        type: "bar",
        data: {
            labels: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
            datasets: [{
                label: "Open Bugs",
                data: [sev.LOW || 0, sev.MEDIUM || 0, sev.HIGH || 0, sev.CRITICAL || 0],
                backgroundColor: ["#0dcaf0", "#ffc107", "#fd7e14", "#dc3545"],
            }],
        },
    });
}

async function initDashboardFilters() {
    if (!Auth.requireAuth()) return;
    const select = document.getElementById("dashProjectFilter");
    const res = await ApiClient.request("/projects/");
    if (res.ok) {
        const data = await res.json();
        (data.results || []).forEach((p) => {
            const opt = document.createElement("option");
            opt.value = p.id;
            opt.textContent = `${p.project_key} – ${p.name}`;
            select.appendChild(opt);
        });
    }
    select.addEventListener("change", () => loadDashboard(select.value));
    await loadDashboard();
}

document.addEventListener("DOMContentLoaded", initDashboardFilters);
