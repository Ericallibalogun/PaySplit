import type { ReactNode } from "react";

/** Ring chart (Figma "Salary Partition"). values are relative weights. */
export function Donut({ segments, size = 180, thickness = 14, children, label }: { segments: { value: number; color: string; label: string }[]; size?: number; thickness?: number; children?: ReactNode; label: string }) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  let offset = 0;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={label}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ebebeb" strokeWidth={thickness} />
        {total > 0
          ? segments.map((s) => {
              const len = (s.value / total) * c;
              const gap = segments.filter((x) => x.value > 0).length > 1 ? 4 : 0;
              const el = (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeLinecap="round"
                  strokeDasharray={`${Math.max(len - gap, 0)} ${c}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })
          : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
