import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { defectsApi } from "../../api/defects";
import type { BugPriority, BugSeverity, TestRunCase } from "../../types";
import { parseApiError } from "../../utils/errors";
import { Button } from "../Button";
import { Input } from "../Input";
import { Modal } from "../Modal";
import { Select } from "../Select";

interface BugFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
  linkedRunCase?: TestRunCase | null;
  onCreated: () => void;
}

export function BugFormModal({
  isOpen,
  onClose,
  projectId,
  linkedRunCase,
  onCreated,
}: BugFormModalProps) {
  const [title, setTitle] = useState(() =>
    linkedRunCase
      ? `Failure in ${linkedRunCase.test_case_code}: ${linkedRunCase.test_case_title_snapshot}`
      : "",
  );
  const [steps, setSteps] = useState(() =>
    linkedRunCase ? `1. Execute ${linkedRunCase.test_case_code}\n2. Observe failure` : "",
  );
  const [expected, setExpected] = useState(() => linkedRunCase?.expected_result_snapshot ?? "");
  const [actual, setActual] = useState(() =>
    linkedRunCase ? linkedRunCase.actual_result || "Failed during execution" : "",
  );
  const [severity, setSeverity] = useState<BugSeverity>("HIGH");
  const [priority, setPriority] = useState<BugPriority>("HIGH");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !steps.trim() || !expected.trim() || !actual.trim()) {
      setError("All defect fields are required.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await defectsApi.create(projectId, {
        title: title.trim(),
        steps_to_reproduce: steps.trim(),
        expected_behavior: expected.trim(),
        actual_behavior: actual.trim(),
        severity,
        priority,
        test_run_case_ids: linkedRunCase ? [linkedRunCase.id] : [],
      });
      toast.success("Bug reported.");
      setTitle("");
      setSteps("");
      setExpected("");
      setActual("");
      onCreated();
      onClose();
    } catch (err) {
      const msg = parseApiError(err, "Failed to report bug.");
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Report Bug">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        <Input
          label="Bug Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as BugSeverity)}
            options={[
              { value: "LOW", label: "Low" },
              { value: "MEDIUM", label: "Medium" },
              { value: "HIGH", label: "High" },
              { value: "CRITICAL", label: "Critical" },
            ]}
          />
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as BugPriority)}
            options={[
              { value: "LOW", label: "Low" },
              { value: "MEDIUM", label: "Medium" },
              { value: "HIGH", label: "High" },
              { value: "URGENT", label: "Urgent" },
            ]}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="bug-steps" className="block text-sm font-medium text-slate-700">
            Steps to Reproduce
          </label>
          <textarea
            id="bug-steps"
            rows={2}
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            required
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Expected Behavior"
            value={expected}
            onChange={(e) => setExpected(e.target.value)}
            required
          />
          <Input
            label="Actual Behavior"
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            required
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" isLoading={isSubmitting}>
            Submit Bug
          </Button>
        </div>
      </form>
    </Modal>
  );
}
