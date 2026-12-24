export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  total: number;
  entityLabel: string;
  segments: DonutSegment[];
}

export function DonutChart({ total, entityLabel, segments }: DonutChartProps) {
  const size = 124;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const nonZero = segments.filter((s) => s.value > 0);
  const gapPx = nonZero.length > 1 ? 3 : 0;

  let cumulativeOffset = 0;

  return (
    <div className="flex items-center justify-between gap-4">
      <ul className="space-y-2 text-xs">
        {segments.map((seg) => (
          <li key={seg.label} className="flex items-center gap-2 text-slate-600">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: seg.color }}
              aria-hidden="true"
            />
            <span>
              {seg.label} <span className="font-medium text-slate-800">({seg.value})</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            nonZero.map((seg) => {
              const rawLength = (seg.value / total) * circumference;
              const dashLength = Math.max(0, rawLength - gapPx);
              const offset = -cumulativeOffset;
              cumulativeOffset += rawLength;
              return (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold tabular-nums leading-tight text-slate-900">
            {total}
          </span>
          <span className="text-[11px] font-medium text-slate-500">{entityLabel}</span>
        </div>
      </div>
    </div>
  );
}
