import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Bug as BugIcon, Plus } from "lucide-react";
import { defectsApi } from "../api/defects";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { BugDetailModal } from "../components/features/BugDetailModal";
import { BugFormModal } from "../components/features/BugFormModal";
import { Input } from "../components/Input";
import { Select } from "../components/Select";
import { SkeletonTable } from "../components/Skeleton";
import { useAuth } from "../hooks/useAuth";
import { useProjects } from "../hooks/useProjects";
import type { Bug } from "../types";
import { parseApiError } from "../utils/errors";

export function BugsPage() {
  const { user } = useAuth();
  const { projects, isLoading: projectsLoading } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [bugs, setBugs] = useState<Bug[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedBug, setSelectedBug] = useState<Bug | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const canReportBug = user?.role_code === "ADMIN" || user?.role_code === "QA_ENGINEER";
  const activeProjectId = selectedProjectId ?? projects[0]?.id ?? null;

  const triggerReload = useCallback(() => {
    setIsLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!activeProjectId) return;
    let cancelled = false;
    defectsApi
      .listByProject(activeProjectId, {
        status: statusFilter || undefined,
        severity: severityFilter || undefined,
        search: searchQuery || undefined,
      })
      .then((data) => {
        if (!cancelled) setBugs(data.results);
      })
      .catch((err) => {
        if (!cancelled) toast.error(parseApiError(err, "Failed to load bugs."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProjectId, statusFilter, severityFilter, searchQuery, reloadTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bugs & Defects</h1>
          <p className="text-sm text-slate-500">Track, investigate, resolve, and verify defects</p>
        </div>
        {canReportBug && activeProjectId && (
          <Button variant="danger" onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Report Bug
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Project"
          value={activeProjectId ? String(activeProjectId) : ""}
          onChange={(e) => {
            setIsLoading(true);
            setSelectedProjectId(Number(e.target.value));
          }}
          disabled={projectsLoading || projects.length === 0}
          options={
            projects.length === 0
              ? [{ value: "", label: "No projects" }]
              : projects.map((p) => ({ value: String(p.id), label: `${p.project_key} – ${p.name}` }))
          }
        />
        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => {
            setIsLoading(true);
            setStatusFilter(e.target.value);
          }}
          options={[
            { value: "", label: "All Statuses" },
            { value: "OPEN", label: "Open" },
            { value: "ASSIGNED", label: "Assigned" },
            { value: "IN_PROGRESS", label: "In Progress" },
            { value: "RESOLVED", label: "Resolved" },
            { value: "READY_FOR_QA", label: "Ready for QA" },
            { value: "VERIFIED", label: "Verified" },
            { value: "CLOSED", label: "Closed" },
            { value: "REOPENED", label: "Reopened" },
          ]}
        />
        <Select
          label="Severity"
          value={severityFilter}
          onChange={(e) => {
            setIsLoading(true);
            setSeverityFilter(e.target.value);
          }}
          options={[
            { value: "", label: "All Severities" },
            { value: "LOW", label: "Low" },
            { value: "MEDIUM", label: "Medium" },
            { value: "HIGH", label: "High" },
            { value: "CRITICAL", label: "Critical" },
          ]}
        />
        <Input
          label="Search"
          placeholder="Search bug code or title..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {isLoading || projectsLoading ? (
        <SkeletonTable rows={5} />
      ) : bugs.length === 0 ? (
        <EmptyState
          icon={<BugIcon className="h-6 w-6" />}
          title="No bugs found"
          description="No defects match your current filters."
          actionLabel={canReportBug && activeProjectId ? "Report Bug" : undefined}
          onAction={canReportBug && activeProjectId ? () => setIsCreateOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="hidden px-4 py-3 md:table-cell">Assignee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bugs.map((bug) => (
                  <tr
                    key={bug.id}
                    onClick={() => setSelectedBug(bug)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-rose-600">
                      {bug.bug_code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{bug.title}</td>
                    <td className="px-4 py-3">
                      <Badge value={bug.severity} />
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <Badge value={bug.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <Badge value={bug.status} />
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                      {bug.assigned_to_name || "Unassigned"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeProjectId && (
        <BugFormModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          projectId={activeProjectId}
          onCreated={triggerReload}
        />
      )}

      <BugDetailModal
        bug={selectedBug}
        onClose={() => setSelectedBug(null)}
        onUpdated={(updated) => {
          setSelectedBug(updated);
          triggerReload();
        }}
      />
    </div>
  );
}
