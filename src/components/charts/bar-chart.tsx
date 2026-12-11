import { formatNaira } from "@/lib/money";

type Series = { key: string; label: string; color: string };

/** Grouped bar chart in plain SVG (Figma "Salary Allocation & Split Cash Flow"). */
export function BarChart<T extends { month: string }>({ data, series, height = 220 }: { data: (T & Record<string, number | string>)[]; series: Series[]; height?: number }) {
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  const nice = niceCeil(max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * nice);
  const W = 640;
  const H = height;
  const padL = 56;
  const padB = 28;
  const plotW = W - padL - 8;
  const plotH = H - padB - 8;
  const group = plotW / data.length;
  const barW = Math.min(18, (group * 0.6) / series.length);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Monthly split cash flow">
        {ticks.map((t) => {
          const y = 8 + plotH - (t / nice) * plotH;
          return (
            <g key={t}>
              <line x1={padL} x2={W - 8} y1={y} y2={y} stroke="#ebebeb" strokeDasharray={t === 0 ? undefined : "4 4"} />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[11px]">
                {formatNaira(t, { compact: true })}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const gx = padL + i * group + group / 2 - (barW * series.length + 4 * (series.length - 1)) / 2;
          return (
            <g key={d.month}>
              {series.map((s, j) => {
                const v = Number(d[s.key]) || 0;
                const h = (v / nice) * plotH;
                return (
                  <rect key={s.key} x={gx + j * (barW + 4)} y={8 + plotH - h} width={barW} height={Math.max(h, 0)} rx={4} fill={s.color}>
                    <title>{`${s.label}, ${d.month}: ${formatNaira(v)}`}</title>
                  </rect>
                );
              })}
              <text x={padL + i * group + group / 2} y={H - 8} textAnchor="middle" className="fill-gray-600 text-[11px]">
                {d.month}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">
        {data.map((d) => `${d.month}: ${series.map((s) => `${s.label} ${formatNaira(Number(d[s.key]) || 0)}`).join(", ")}`).join("; ")}
      </figcaption>
    </figure>
  );
}

function niceCeil(v: number) {
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * exp;
}
