import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { testCasesApi } from "../../api/testcases";
import type { TestCasePriority, TestCaseType } from "../../types";
import { parseApiError } from "../../utils/errors";
import { Button } from "../Button";
import { Input } from "../Input";
import { Modal } from "../Modal";
import { Select } from "../Select";

interface TestCaseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
  onCreated: () => void;
}

export function TestCaseFormModal({
  isOpen,
  onClose,
  projectId,
  onCreated,
}: TestCaseFormModalProps) {
  const [title, setTitle] = useState("");
  const [module, setModule] = useState("");
  const [priority, setPriority] = useState<TestCasePriority>("MEDIUM");
  const [testType, setTestType] = useState<TestCaseType>("FUNCTIONAL");
  const [expectedResult, setExpectedResult] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !module.trim() || !expectedResult.trim()) {
      setError("Title, module, and expected result are required.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await testCasesApi.create(projectId, {
        title: title.trim(),
        module: module.trim(),
        priority,
        test_type: testType,
        expected_result: expectedResult.trim(),
      });
      toast.success("Test case created.");
      setTitle("");
      setModule("");
      setExpectedResult("");
      onCreated();
      onClose();
    } catch (err) {
      const msg = parseApiError(err, "Failed to create test case.");
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Test Case">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        <Input
          label="Title"
          placeholder="Verify login with valid credentials"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <Input
          label="Module"
          placeholder="Authentication"
          value={module}
          onChange={(e) => setModule(e.target.value)}
          required
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TestCasePriority)}
            options={[
              { value: "LOW", label: "Low" },
              { value: "MEDIUM", label: "Medium" },
              { value: "HIGH", label: "High" },
              { value: "CRITICAL", label: "Critical" },
            ]}
          />
          <Select
            label="Test Type"
            value={testType}
            onChange={(e) => setTestType(e.target.value as TestCaseType)}
            options={[
              { value: "FUNCTIONAL", label: "Functional" },
              { value: "REGRESSION", label: "Regression" },
              { value: "SMOKE", label: "Smoke" },
              { value: "INTEGRATION", label: "Integration" },
              { value: "SECURITY", label: "Security" },
            ]}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="tc-expected" className="block text-sm font-medium text-slate-700">
            Expected Result
          </label>
          <textarea
            id="tc-expected"
            rows={3}
            value={expectedResult}
            onChange={(e) => setExpectedResult(e.target.value)}
            placeholder="User should log in and see the dashboard."
            required
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Create Test Case
          </Button>
        </div>
      </form>
    </Modal>
  );
}
