import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Archive, CheckSquare, Plus } from "lucide-react";
import { testCasesApi } from "../api/testcases";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { TestCaseFormModal } from "../components/features/TestCaseFormModal";
import { Input } from "../components/Input";
import { Select } from "../components/Select";
import { SkeletonTable } from "../components/Skeleton";
import { useAuth } from "../hooks/useAuth";
import { useProjects } from "../hooks/useProjects";
import type { TestCase } from "../types";
import { parseApiError } from "../utils/errors";

export function TestCasesPage() {
  const { user } = useAuth();
  const { projects, isLoading: projectsLoading } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [cases, setCases] = useState<TestCase[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<TestCase | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const canEditCases = user?.role_code === "ADMIN" || user?.role_code === "QA_ENGINEER";
  const activeProjectId = selectedProjectId ?? projects[0]?.id ?? null;

  const triggerReload = useCallback(() => {
    setIsLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!activeProjectId) return;
    let cancelled = false;
    testCasesApi
      .listByProject(activeProjectId, {
        priority: priorityFilter || undefined,
        search: searchQuery || undefined,
        is_archived: false,
      })
      .then((data) => {
        if (!cancelled) setCases(data.results);
      })
      .catch((err) => {
        if (!cancelled) toast.error(parseApiError(err, "Failed to load test cases."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProjectId, priorityFilter, searchQuery, reloadTick]);

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setIsArchiving(true);
    try {
      await testCasesApi.archive(archiveTarget.id);
      toast.success(`Archived ${archiveTarget.test_case_code}`);
      setArchiveTarget(null);
      triggerReload();
    } catch (err) {
      toast.error(parseApiError(err, "Failed to archive test case."));
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Test Cases</h1>
          <p className="text-sm text-slate-500">Author and organize project test cases</p>
        </div>
        {canEditCases && activeProjectId && (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Test Case
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200 sm:grid-cols-3">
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
              ? [{ value: "", label: "No projects available" }]
              : projects.map((p) => ({ value: String(p.id), label: `${p.project_key} – ${p.name}` }))
          }
        />
        <Select
          label="Priority"
          value={priorityFilter}
          onChange={(e) => {
            setIsLoading(true);
            setPriorityFilter(e.target.value);
          }}
          options={[
            { value: "", label: "All Priorities" },
            { value: "LOW", label: "Low" },
            { value: "MEDIUM", label: "Medium" },
            { value: "HIGH", label: "High" },
            { value: "CRITICAL", label: "Critical" },
          ]}
        />
        <Input
          label="Search"
          placeholder="Search code, title, module..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {isLoading || projectsLoading ? (
        <SkeletonTable rows={5} />
      ) : cases.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="No test cases found"
          description="Create a test case or adjust your filters."
          actionLabel={canEditCases && activeProjectId ? "Create Test Case" : undefined}
          onAction={canEditCases && activeProjectId ? () => setIsCreateOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Module</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="hidden px-4 py-3 md:table-cell">Type</th>
                  {canEditCases && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cases.map((tc) => (
                  <tr key={tc.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-600">
                      {tc.test_case_code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{tc.title}</td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{tc.module}</td>
                    <td className="px-4 py-3">
                      <Badge value={tc.priority} />
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                      {tc.test_type}
                    </td>
                    {canEditCases && (
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Archive ${tc.test_case_code}`}
                          onClick={() => setArchiveTarget(tc)}
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeProjectId && (
        <TestCaseFormModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          projectId={activeProjectId}
          onCreated={triggerReload}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Test Case"
        message={`Archive ${archiveTarget?.test_case_code ?? ""}? Historical execution records will remain preserved.`}
        confirmLabel="Archive"
        isLoading={isArchiving}
      />
    </div>
  );
}
