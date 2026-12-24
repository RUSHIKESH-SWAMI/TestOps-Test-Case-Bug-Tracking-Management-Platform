export interface TrendPoint {
  label: string;
  value: number;
}

interface TrendLineChartProps {
  points: TrendPoint[];
}

export function TrendLineChart({ points }: TrendLineChartProps) {
  const width = 760;
  const height = 210;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...points.map((p) => p.value), 5);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxVal * ratio));

  const coords = points.map((pt, idx) => {
    const x =
      points.length > 1 ? padLeft + (idx / (points.length - 1)) * plotW : padLeft + plotW / 2;
    const y = padTop + plotH - (pt.value / maxVal) * plotH;
    return { x, y, ...pt };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full min-w-[480px]"
        role="img"
        aria-label="Execution progress trend chart"
      >
        {yTicks.map((tick) => {
          const y = padTop + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {coords.length > 0 && (
          <path d={pathD} fill="none" stroke="#1D4ED8" strokeWidth={2} strokeLinejoin="round" />
        )}

        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r={3.5} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth={1.5} />
            <text
              x={c.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 text-[10px]"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
