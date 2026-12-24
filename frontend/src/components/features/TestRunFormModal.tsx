import { useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { executionsApi } from "../../api/executions";
import { testCasesApi } from "../../api/testcases";
import type { TestCase } from "../../types";
import { parseApiError } from "../../utils/errors";
import { Button } from "../Button";
import { Input } from "../Input";
import { Modal } from "../Modal";

interface TestRunFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
  onCreated: () => void;
}

export function TestRunFormModal({
  isOpen,
  onClose,
  projectId,
  onCreated,
}: TestRunFormModalProps) {
  const [name, setName] = useState("");
  const [releaseVersion, setReleaseVersion] = useState("");
  const [availableCases, setAvailableCases] = useState<TestCase[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !projectId) return;
    testCasesApi
      .listByProject(projectId, { is_archived: false })
      .then((data) => {
        setAvailableCases(data.results);
        setSelectedIds(data.results.map((tc) => tc.id));
      })
      .catch(() => setAvailableCases([]));
  }, [isOpen, projectId]);

  const toggleCase = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedIds.length === 0) {
      setError("Run name and at least one test case are required.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await executionsApi.createRun(projectId, {
        name: name.trim(),
        release_version: releaseVersion.trim(),
        test_case_ids: selectedIds,
      });
      toast.success("Test run created.");
      setName("");
      setReleaseVersion("");
      onCreated();
      onClose();
    } catch (err) {
      const msg = parseApiError(err, "Failed to create test run.");
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Test Run">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        <Input
          label="Run Name"
          placeholder="Sprint 1 Regression"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Input
          label="Release Version"
          placeholder="v1.0.0"
          value={releaseVersion}
          onChange={(e) => setReleaseVersion(e.target.value)}
        />
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">
            Select Test Cases ({selectedIds.length} selected)
          </p>
          <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-3">
            {availableCases.length === 0 ? (
              <p className="text-xs text-slate-500">No active test cases in this project.</p>
            ) : (
              availableCases.map((tc) => (
                <label key={tc.id} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(tc.id)}
                    onChange={() => toggleCase(tc.id)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="font-mono text-xs text-slate-500">{tc.test_case_code}</span>
                  <span className="truncate text-slate-800">{tc.title}</span>
                </label>
              ))
            )}
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Create Run
          </Button>
        </div>
      </form>
    </Modal>
  );
}
