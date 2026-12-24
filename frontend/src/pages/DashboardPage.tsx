import { useEffect, useState } from "react";
import { Bug, CheckCircle2, FolderKanban, ListChecks, XCircle } from "lucide-react";
import { reportsApi } from "../api/reports";
import { Select } from "../components/Select";
import { SkeletonCard } from "../components/Skeleton";
import { useProjects } from "../hooks/useProjects";
import type { BugSeverity, DashboardReport } from "../types";
import { parseApiError } from "../utils/errors";

const SEVERITY_ORDER: BugSeverity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
const SEVERITY_COLORS: Record<BugSeverity, string> = {
  CRITICAL: "bg-rose-600",
  HIGH: "bg-amber-500",
  MEDIUM: "bg-sky-500",
  LOW: "bg-slate-400",
};

export function DashboardPage() {
  const { projects } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const pid = selectedProjectId ? Number(selectedProjectId) : undefined;
    reportsApi
      .getDashboard(pid)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(parseApiError(err, "Failed to load dashboard metrics."));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProjectId]);

  const totalExecutions = report
    ? report.passed_tests + report.failed_tests + report.blocked_tests + report.not_executed_tests
    : 0;
  const passRate =
    totalExecutions > 0 && report
      ? Math.round((report.passed_tests / totalExecutions) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quality Dashboard</h1>
          <p className="text-sm text-slate-500">Real-time testing progress and defect metrics</p>
        </div>
        <div className="w-full sm:w-64">
          <Select
            label="Filter by Project"
            value={selectedProjectId}
            onChange={(e) => {
              setIsLoading(true);
              setSelectedProjectId(e.target.value);
            }}
            options={[
              { value: "", label: "All Assigned Projects" },
              ...projects.map((p) => ({ value: String(p.id), label: `${p.project_key} – ${p.name}` })),
            ]}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {isLoading || !report ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Active Projects</span>
                <FolderKanban className="h-5 w-5 text-indigo-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">{report.active_projects}</p>
            </div>

            <div className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Total Test Cases</span>
                <ListChecks className="h-5 w-5 text-slate-700" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">{report.total_test_cases}</p>
            </div>

            <div className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Passed / Failed</span>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                <span className="text-emerald-600">{report.passed_tests}</span>
                <span className="mx-1 text-slate-300">/</span>
                <span className="text-rose-600">{report.failed_tests}</span>
              </p>
            </div>

            <div className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Open / Closed Bugs</span>
                <Bug className="h-5 w-5 text-rose-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                <span className="text-rose-600">{report.open_bugs}</span>
                <span className="mx-1 text-slate-300">/</span>
                <span className="text-slate-600">{report.closed_bugs}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Execution Summary</h2>
                <span className="text-sm font-semibold text-indigo-600">{passRate}% Pass Rate</span>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Passed
                  </span>
                  <span className="font-semibold text-slate-900">{report.passed_tests}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600">
                    <XCircle className="h-4 w-4 text-rose-600" /> Failed
                  </span>
                  <span className="font-semibold text-slate-900">{report.failed_tests}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Blocked</span>
                  <span className="font-semibold text-slate-900">{report.blocked_tests}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Not Executed</span>
                  <span className="font-semibold text-slate-900">{report.not_executed_tests}</span>
                </div>
              </div>
            </section>

            <section className="rounded-xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
              <h2 className="mb-4 text-base font-semibold text-slate-900">
                Open Bugs by Severity
              </h2>
              <div className="space-y-3">
                {SEVERITY_ORDER.map((sev) => {
                  const count = report.bug_severity_distribution[sev] ?? 0;
                  const pct = report.open_bugs > 0 ? Math.round((count / report.open_bugs) * 100) : 0;
                  return (
                    <div key={sev} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span>{sev}</span>
                        <span>{count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${SEVERITY_COLORS[sev]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
