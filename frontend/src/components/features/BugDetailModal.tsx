import { useCallback, useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { defectsApi } from "../../api/defects";
import { useAuth } from "../../hooks/useAuth";
import type { Bug, BugComment, BugHistory, BugStatus } from "../../types";
import { parseApiError } from "../../utils/errors";
import { formatDate, formatLabel } from "../../utils/format";
import { Badge } from "../Badge";
import { Button } from "../Button";
import { Modal } from "../Modal";

interface BugDetailModalProps {
  bug: Bug | null;
  onClose: () => void;
  onUpdated: (updated: Bug) => void;
}

const NEXT_STATUSES: Record<BugStatus, BugStatus[]> = {
  OPEN: ["ASSIGNED", "IN_PROGRESS"],
  ASSIGNED: ["IN_PROGRESS"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: ["READY_FOR_QA"],
  READY_FOR_QA: ["VERIFIED", "REOPENED"],
  REOPENED: ["IN_PROGRESS", "ASSIGNED"],
  VERIFIED: ["CLOSED", "REOPENED"],
  CLOSED: ["REOPENED"],
};

export function BugDetailModal({ bug, onClose, onUpdated }: BugDetailModalProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<BugComment[]>([]);
  const [history, setHistory] = useState<BugHistory[]>([]);
  const [commentBody, setCommentBody] = useState("");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isCommenting, setIsCommenting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const refreshDetails = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!bug) return;
    let cancelled = false;
    Promise.all([defectsApi.listComments(bug.id), defectsApi.listHistory(bug.id)])
      .then(([cData, hData]) => {
        if (!cancelled) {
          setComments(cData.results);
          setHistory(hData.results);
        }
      })
      .catch(() => {
        // Ignore detail fetch failure
      });
    return () => {
      cancelled = true;
    };
  }, [bug, reloadTick]);

  if (!bug) return null;

  const allowedTransitions = NEXT_STATUSES[bug.status] ?? [];

  const handleTransition = async (target: BugStatus) => {
    setIsTransitioning(true);
    try {
      const updated = await defectsApi.transition(bug.id, target);
      toast.success(`Moved to ${formatLabel(target)}`);
      onUpdated(updated);
      refreshDetails();
    } catch (err) {
      toast.error(parseApiError(err, "Transition not permitted."));
    } finally {
      setIsTransitioning(false);
    }
  };

  const handleComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setIsCommenting(true);
    try {
      await defectsApi.addComment(bug.id, commentBody.trim());
      setCommentBody("");
      toast.success("Comment added.");
      refreshDetails();
    } catch (err) {
      toast.error(parseApiError(err, "Failed to add comment."));
    } finally {
      setIsCommenting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(bug)}
      onClose={onClose}
      title={`${bug.bug_code} — ${bug.title}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge value={bug.status} />
          <Badge value={bug.severity} />
          <Badge value={bug.priority} />
          <span className="text-xs text-slate-500">
            Reported by {bug.reported_by_name} on {formatDate(bug.created_at)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-semibold text-slate-700">Expected Behavior</p>
            <p className="mt-1 text-slate-600">{bug.expected_behavior}</p>
          </div>
          <div>
            <p className="font-semibold text-slate-700">Actual Behavior</p>
            <p className="mt-1 text-slate-600">{bug.actual_behavior}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="font-semibold text-slate-700">Steps to Reproduce</p>
            <pre className="mt-1 whitespace-pre-wrap font-sans text-slate-600">
              {bug.steps_to_reproduce}
            </pre>
          </div>
        </div>

        {allowedTransitions.length > 0 && user && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Workflow Actions
            </p>
            <div className="flex flex-wrap gap-2">
              {allowedTransitions.map((target) => (
                <Button
                  key={target}
                  size="sm"
                  variant={target === "REOPENED" ? "danger" : "primary"}
                  disabled={isTransitioning}
                  onClick={() => handleTransition(target)}
                >
                  Move to {formatLabel(target)}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Comments ({comments.length})
          </h3>
          <div className="max-h-40 space-y-2 overflow-y-auto">
            {comments.map((c) => (
              <div key={c.id} className="rounded-lg border border-slate-200 p-2.5 text-sm">
                <div className="flex justify-between text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{c.author_name}</span>
                  <span>{formatDate(c.created_at)}</span>
                </div>
                <p className="mt-1 text-slate-700">{c.body}</p>
              </div>
            ))}
          </div>
          <form onSubmit={handleComment} className="flex gap-2">
            <input
              type="text"
              aria-label="Add investigation comment"
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Add investigation or retest comment..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <Button type="submit" size="sm" isLoading={isCommenting}>
              Post
            </Button>
          </form>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">Audit History</h3>
          <ul className="max-h-32 space-y-1.5 overflow-y-auto text-xs text-slate-600">
            {history.map((h) => (
              <li key={h.id} className="flex justify-between gap-2">
                <span>
                  <strong>{h.changed_by_name}</strong> changed {h.field_name}{" "}
                  {h.old_value ? `from ${h.old_value} ` : ""}to{" "}
                  <strong>{h.new_value}</strong>
                </span>
                <span className="shrink-0 text-slate-400">{formatDate(h.changed_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
