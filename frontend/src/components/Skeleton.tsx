export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
      <div className="h-4 w-24 rounded bg-slate-200" />
      <div className="mt-3 h-8 w-16 rounded bg-slate-200" />
    </div>
  );
}

export function SkeletonTable({ rows = 4 }: { rows?: number }) {
  return (
    <div
      aria-label="Loading content"
      className="animate-pulse space-y-3 rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200"
    >
      <div className="h-5 w-1/3 rounded bg-slate-200" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-10 w-full rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}
