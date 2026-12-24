import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { projectsApi } from "../../api/projects";
import { parseApiError } from "../../utils/errors";
import { Button } from "../Button";
import { Input } from "../Input";
import { Modal } from "../Modal";

interface ProjectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function ProjectFormModal({ isOpen, onClose, onCreated }: ProjectFormModalProps) {
  const [name, setName] = useState("");
  const [projectKey, setProjectKey] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !projectKey.trim()) {
      setError("Project name and key are required.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await projectsApi.create({
        name: name.trim(),
        project_key: projectKey.trim().toUpperCase(),
        description: description.trim(),
      });
      toast.success("Project created.");
      setName("");
      setProjectKey("");
      setDescription("");
      onCreated();
      onClose();
    } catch (err) {
      const msg = parseApiError(err, "Failed to create project.");
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Project">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        <Input
          label="Project Name"
          placeholder="e.g. E-commerce Platform"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Input
          label="Project Key"
          placeholder="e.g. ECOM"
          value={projectKey}
          onChange={(e) => setProjectKey(e.target.value.toUpperCase())}
          maxLength={15}
          required
        />
        <div className="space-y-1.5">
          <label htmlFor="proj-desc" className="block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            id="proj-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief project overview..."
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Create Project
          </Button>
        </div>
      </form>
    </Modal>
  );
}
