import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Bug as BugIcon, PlayCircle, Plus } from "lucide-react";
import { executionsApi } from "../api/executions";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { BugFormModal } from "../components/features/BugFormModal";
import { TestRunFormModal } from "../components/features/TestRunFormModal";
import { Select } from "../components/Select";
import { SkeletonTable } from "../components/Skeleton";
import { useAuth } from "../hooks/useAuth";
import { useProjects } from "../hooks/useProjects";
import type { ExecutionStatus, TestRun, TestRunCase } from "../types";
import { parseApiError } from "../utils/errors";

export function ExecutionsPage() {
  const { user } = useAuth();
  const { projects, isLoading: projectsLoading } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [runCases, setRunCases] = useState<TestRunCase[]>([]);
  const [isLoadingRuns, setIsLoadingRuns] = useState(false);
  const [isLoadingCases, setIsLoadingCases] = useState(false);
  const [isCreateRunOpen, setIsCreateRunOpen] = useState(false);
  const [bugSourceCase, setBugSourceCase] = useState<TestRunCase | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const canExecute = user?.role_code === "ADMIN" || user?.role_code === "QA_ENGINEER";
  const activeProjectId = selectedProjectId ?? projects[0]?.id ?? null;
  const activeRun = runs.find((r) => r.id === selectedRunId) ?? runs[0] ?? null;

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!activeProjectId) return;
    let cancelled = false;
    executionsApi
      .listRuns(activeProjectId)
      .then((data) => {
        if (!cancelled) {
          setRuns(data.results);
        }
      })
      .catch((err) => {
        if (!cancelled) toast.error(parseApiError(err, "Failed to load test runs."));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRuns(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProjectId, reloadTick]);

  useEffect(() => {
    if (!activeRun) return;
    let cancelled = false;
    executionsApi
      .listRunCases(activeRun.id)
      .then((data) => {
        if (!cancelled) setRunCases(data.results);
      })
      .catch((err) => {
        if (!cancelled) toast.error(parseApiError(err, "Failed to load run cases."));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCases(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeRun, reloadTick]);

  const handleRecordStatus = async (runCaseId: number, status: ExecutionStatus) => {
    try {
      await executionsApi.recordResult(runCaseId, { status });
      toast.success(`Marked ${status}`);
      triggerReload();
    } catch (err) {
      toast.error(parseApiError(err, "Failed to update execution result."));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Test Executions</h1>
          <p className="text-sm text-slate-500">Execute test runs and track immutable history</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full sm:w-56">
            <Select
              label="Project"
              value={activeProjectId ? String(activeProjectId) : ""}
              onChange={(e) => {
                setIsLoadingRuns(true);
                setSelectedProjectId(Number(e.target.value));
              }}
              disabled={projectsLoading || projects.length === 0}
              options={
                projects.length === 0
                  ? [{ value: "", label: "No projects" }]
                  : projects.map((p) => ({ value: String(p.id), label: `${p.project_key} – ${p.name}` }))
              }
            />
          </div>
          {canExecute && activeProjectId && (
            <Button onClick={() => setIsCreateRunOpen(true)}>
              <Plus className="h-4 w-4" />
              New Test Run
            </Button>
          )}
        </div>
      </div>

      {isLoadingRuns || projectsLoading ? (
        <SkeletonTable rows={4} />
      ) : runs.length === 0 ? (
        <EmptyState
          icon={<PlayCircle className="h-6 w-6" />}
          title="No test runs yet"
          description="Create a test run to start executing test cases."
          actionLabel={canExecute && activeProjectId ? "Create Test Run" : undefined}
          onAction={canExecute && activeProjectId ? () => setIsCreateRunOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Test Runs
            </h2>
            {runs.map((run) => {
              const isSelected = activeRun?.id === run.id;
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => {
                    setIsLoadingCases(true);
                    setSelectedRunId(run.id);
                  }}
                  className={`w-full rounded-xl p-4 text-left transition-colors ring-1 ${
                    isSelected
                      ? "bg-indigo-50 ring-indigo-500"
                      : "bg-white ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{run.name}</span>
                    <Badge value={run.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>{run.release_version || "No release"}</span>
                    <span className="font-semibold text-indigo-600">
                      {run.stats.pass_rate}% Pass ({run.stats.passed}/{run.stats.total})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-2">
            {isLoadingCases ? (
              <SkeletonTable rows={4} />
            ) : (
              <div className="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
                <div className="border-b border-slate-100 px-4 py-3">
                  <h2 className="font-semibold text-slate-900">
                    {activeRun?.name ?? "Test Run Cases"}
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {runCases.map((rc) => (
                    <div
                      key={rc.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-indigo-600">
                            {rc.test_case_code}
                          </span>
                          <Badge value={rc.status} />
                        </div>
                        <p className="text-sm font-medium text-slate-900">
                          {rc.test_case_title_snapshot}
                        </p>
                        <p className="text-xs text-slate-500">
                          Expected: {rc.expected_result_snapshot}
                        </p>
                      </div>

                      {canExecute && (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => handleRecordStatus(rc.id, "PASS")}
                          >
                            Pass
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => handleRecordStatus(rc.id, "FAIL")}
                          >
                            Fail
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleRecordStatus(rc.id, "BLOCKED")}
                          >
                            Block
                          </Button>
                          {rc.status === "FAIL" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setBugSourceCase(rc)}
                            >
                              <BugIcon className="h-3.5 w-3.5 text-rose-600" />
                              Report Bug
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeProjectId && (
        <TestRunFormModal
          isOpen={isCreateRunOpen}
          onClose={() => setIsCreateRunOpen(false)}
          projectId={activeProjectId}
          onCreated={triggerReload}
        />
      )}

      {activeProjectId && (
        <BugFormModal
          key={bugSourceCase?.id ?? "new"}
          isOpen={Boolean(bugSourceCase)}
          onClose={() => setBugSourceCase(null)}
          projectId={activeProjectId}
          linkedRunCase={bugSourceCase}
          onCreated={() => toast.success("Defect linked to failed test execution.")}
        />
      )}
    </div>
  );
}
