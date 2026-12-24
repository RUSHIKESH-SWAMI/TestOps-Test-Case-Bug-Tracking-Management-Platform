import { useState } from "react";
import toast from "react-hot-toast";
import { Archive, FolderKanban, Plus, Users } from "lucide-react";
import { projectsApi } from "../api/projects";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { ProjectFormModal } from "../components/features/ProjectFormModal";
import { SkeletonTable } from "../components/Skeleton";
import { useAuth } from "../hooks/useAuth";
import { useProjects } from "../hooks/useProjects";
import type { Project } from "../types";
import { parseApiError } from "../utils/errors";
import { formatDate } from "../utils/format";

export function ProjectsPage() {
  const { user } = useAuth();
  const { projects, isLoading, error, refetch } = useProjects();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Project | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const canManageProjects =
    user?.role_code === "ADMIN" || user?.role_code === "PROJECT_MANAGER";

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setIsArchiving(true);
    try {
      await projectsApi.archive(archiveTarget.id);
      toast.success(`Archived ${archiveTarget.project_key}`);
      setArchiveTarget(null);
      void refetch();
    } catch (err) {
      toast.error(parseApiError(err, "Failed to archive project."));
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="text-sm text-slate-500">Manage software projects and team assignments</p>
        </div>
        {canManageProjects && (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {isLoading ? (
        <SkeletonTable rows={4} />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No projects yet"
          description="Create your first project to organize test cases, runs, and defects."
          actionLabel={canManageProjects ? "Create Project" : undefined}
          onAction={canManageProjects ? () => setIsCreateOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((proj) => (
            <article
              key={proj.id}
              className="flex flex-col justify-between rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                    {proj.project_key}
                  </span>
                  <Badge value={proj.status} />
                </div>
                <h2 className="mt-3 text-lg font-semibold text-slate-900">{proj.name}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                  {proj.description || "No description provided."}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {proj.member_count}
                  </span>
                  <span>Updated {formatDate(proj.updated_at)}</span>
                </div>
                {canManageProjects && proj.status !== "ARCHIVED" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Archive ${proj.project_key}`}
                    onClick={() => setArchiveTarget(proj)}
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <ProjectFormModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={() => void refetch()}
      />

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Project"
        message={`Are you sure you want to archive ${archiveTarget?.name ?? ""}?`}
        confirmLabel="Archive"
        isLoading={isArchiving}
      />
    </div>
  );
}
