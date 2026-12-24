import { formatLabel } from "../utils/format";

type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "brand";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  info: "bg-sky-50 text-sky-700 ring-sky-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  danger: "bg-rose-50 text-rose-700 ring-rose-200",
  brand: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  ACTIVE: "success",
  PASS: "success",
  VERIFIED: "success",
  CLOSED: "neutral",
  COMPLETED: "success",
  FAIL: "danger",
  CRITICAL: "danger",
  URGENT: "danger",
  OPEN: "danger",
  REOPENED: "danger",
  BLOCKED: "warning",
  HIGH: "warning",
  IN_PROGRESS: "info",
  ASSIGNED: "info",
  READY_FOR_QA: "brand",
  RESOLVED: "brand",
  MEDIUM: "info",
  LOW: "neutral",
  NOT_EXECUTED: "neutral",
  PLANNED: "neutral",
  ARCHIVED: "neutral",
};

export function Badge({ value, tone }: { value: string; tone?: BadgeTone }) {
  const resolvedTone = tone ?? STATUS_TONE_MAP[value] ?? "neutral";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE_CLASSES[resolvedTone]}`}
    >
      {formatLabel(value)}
    </span>
  );
}
