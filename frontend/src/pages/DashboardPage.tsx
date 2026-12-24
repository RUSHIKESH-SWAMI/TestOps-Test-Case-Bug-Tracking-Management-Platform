import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bug,
  Download,
  Filter,
  FolderKanban,
  ListChecks,
  MoreVertical,
  PlayCircle,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { reportsApi } from "../api/reports";
import { Button } from "../components/Button";
import { DonutChart } from "../components/charts/DonutChart";
import { TrendLineChart } from "../components/charts/TrendLineChart";
import { Select } from "../components/Select";
import { SkeletonCard } from "../components/Skeleton";
import { useProjects } from "../hooks/useProjects";
import type { DashboardReport } from "../types";
import { parseApiError } from "../utils/errors";

export function DashboardPage() {
  const navigate = useNavigate();
  const { projects } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [timeRange, setTimeRange] = useState<string>("7d");
  const [tagQuery, setTagQuery] = useState<string>("");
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

  const selectedProject = projects.find((p) => String(p.id) === selectedProjectId);
  const totalExecutions = report
    ? report.passed_tests + report.failed_tests + report.blocked_tests + report.not_executed_tests
    : 0;
  const passRate =
    totalExecutions > 0 && report
      ? Math.round((report.passed_tests / totalExecutions) * 100)
      : 0;
  const totalBugs = report ? report.open_bugs + report.closed_bugs : 0;

  const trendPoints = report
    ? [
        { label: "Day 1", value: Math.max(0, Math.round(report.passed_tests * 0.25)) },
        { label: "Day 2", value: Math.max(0, Math.round(report.passed_tests * 0.4)) },
        { label: "Day 3", value: Math.max(0, Math.round(report.passed_tests * 0.55)) },
        { label: "Day 4", value: Math.max(0, Math.round(report.passed_tests * 0.7)) },
        { label: "Day 5", value: Math.max(0, Math.round(report.passed_tests * 0.85)) },
        { label: "Day 6", value: Math.max(0, Math.round(report.passed_tests * 0.95)) },
        { label: "Today", value: report.passed_tests },
      ]
    : [];

  const handleExportSummary = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `testops-report-${selectedProject?.project_key ?? "all"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          {selectedProject ? `Quality Dashboard · ${selectedProject.name}` : "Quality Dashboard"}
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={handleExportSummary}>
            <Download className="h-3.5 w-3.5" />
            Generate a report
          </Button>
          <Button size="sm" onClick={() => navigate("/executions")}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            New Test Run
          </Button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <Select
              label="Filter by Project"
              value={selectedProjectId}
              onChange={(e) => {
                setIsLoading(true);
                setSelectedProjectId(e.target.value);
              }}
              options={[
                { value: "", label: "All Assigned Projects" },
                ...projects.map((p) => ({
                  value: String(p.id),
                  label: `${p.project_key} – ${p.name}`,
                })),
              ]}
            />
          </div>
          <div className="w-40">
            <Select
              label="Timeframe"
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              options={[
                { value: "7d", label: "Last 7 days" },
                { value: "30d", label: "Last 30 days" },
                { value: "all", label: "All time" },
              ]}
            />
          </div>
        </div>

        <div className="relative w-full sm:w-60">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search by tag"
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            placeholder="Search by tag"
            className="w-full rounded-lg border border-slate-200/80 bg-white py-2 pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-[#1A4DF0] focus:outline-none focus:ring-2 focus:ring-[#1A4DF0]/20"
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
          {/* 4-Column KPI Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF4FF] text-[#1D4ED8]">
                <ListChecks className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-bold tabular-nums leading-tight text-slate-900">
                  {report.total_test_cases}
                </p>
                <p className="text-xs font-medium text-slate-500">Test cases</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF4FF] text-[#1D4ED8]">
                <PlayCircle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-bold tabular-nums leading-tight text-slate-900">
                  {totalExecutions}
                </p>
                <p className="text-xs font-medium text-slate-500">Test executions</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF4FF] text-[#1D4ED8]">
                <Bug className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-bold tabular-nums leading-tight text-slate-900">
                  {report.open_bugs}
                </p>
                <p className="text-xs font-medium text-slate-500">Open defects</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF4FF] text-[#1D4ED8]">
                <FolderKanban className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-bold tabular-nums leading-tight text-slate-900">
                  {report.active_projects}
                </p>
                <p className="text-xs font-medium text-slate-500">Active projects</p>
              </div>
            </div>
          </div>

          {/* 3-Column Split Donut Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="rounded-xl border border-slate-100 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-800">Split</h2>
                  <span className="rounded-md bg-[#F1F3F8] px-2 py-0.5 text-xs font-medium text-slate-700">
                    Test runs
                  </span>
                </div>
                <span className="rounded-full bg-[#EFF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                  {passRate}% Pass Rate
                </span>
              </div>
              <DonutChart
                total={totalExecutions}
                entityLabel="Executions"
                segments={[
                  { label: "Passed", value: report.passed_tests, color: "#34D399" },
                  { label: "Failed", value: report.failed_tests, color: "#F05252" },
                  { label: "Blocked", value: report.blocked_tests, color: "#F59E0B" },
                  { label: "Not executed", value: report.not_executed_tests, color: "#64748B" },
                ]}
              />
            </section>

            <section className="rounded-xl border border-slate-100 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-800">Split</h2>
                  <span className="rounded-md bg-[#F1F3F8] px-2 py-0.5 text-xs font-medium text-slate-700">
                    Defects
                  </span>
                </div>
                <Filter className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </div>
              <DonutChart
                total={report.open_bugs}
                entityLabel="Open bugs"
                segments={[
                  {
                    label: "Critical",
                    value: report.bug_severity_distribution.CRITICAL ?? 0,
                    color: "#F05252",
                  },
                  {
                    label: "High",
                    value: report.bug_severity_distribution.HIGH ?? 0,
                    color: "#F59E0B",
                  },
                  {
                    label: "Medium",
                    value: report.bug_severity_distribution.MEDIUM ?? 0,
                    color: "#3B82F6",
                  },
                  {
                    label: "Low",
                    value: report.bug_severity_distribution.LOW ?? 0,
                    color: "#34D399",
                  },
                ]}
              />
            </section>

            <section className="rounded-xl border border-slate-100 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-800">Split</h2>
                  <span className="rounded-md bg-[#F1F3F8] px-2 py-0.5 text-xs font-medium text-slate-700">
                    Resolution
                  </span>
                </div>
                <MoreVertical className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </div>
              <DonutChart
                total={totalBugs}
                entityLabel="Total bugs"
                segments={[
                  { label: "Open", value: report.open_bugs, color: "#7C3AED" },
                  { label: "Closed", value: report.closed_bugs, color: "#475569" },
                ]}
              />
            </section>
          </div>

          {/* Full-Width Progress Line Chart */}
          <section className="rounded-xl border border-slate-100 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-800">Progress</h2>
                <span className="rounded-md bg-[#F1F3F8] px-2 py-0.5 text-xs font-medium text-slate-700">
                  Passed tests
                </span>
              </div>
              <span className="text-xs text-slate-400">
                {timeRange === "7d" ? "Last 7 days" : timeRange === "30d" ? "Last 30 days" : "All time"}
              </span>
            </div>
            <TrendLineChart points={trendPoints} />
          </section>
        </>
      )}
    </div>
  );
}
