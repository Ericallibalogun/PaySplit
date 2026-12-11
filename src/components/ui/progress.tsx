import { cn } from "@/lib/utils";

/** Single allocation bar (Figma: allocation progress cards). value 0..100 */
export function ProgressBar({
  value,
  className,
  tone = "brand",
  striped,
}: {
  value: number;
  className?: string;
  tone?: "brand" | "success" | "warning" | "dark";
  /** Figma goal bars: diagonal stripes. */
  striped?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const color = tone === "success" ? "bg-success" : tone === "warning" ? "bg-warning" : tone === "dark" ? "bg-ink" : "bg-brand-500";
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-gray-100", className)}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cn("h-full rounded-full transition-[width]", color, striped && "bar-stripes")} style={{ width: `${clamped}%` }} />
    </div>
  );
}

/** Stacked bar for split allocation. segments in percent. */
export function StackedBar({ segments, className, striped }: { segments: { value: number; color: string; label: string }[]; className?: string; striped?: boolean }) {
  return (
    <div className={cn("flex h-3 w-full overflow-hidden rounded-full bg-gray-100", className)} role="img" aria-label={segments.map((s) => `${s.label} ${s.value}%`).join(", ")}>
      {segments.map((s) => (
        <div key={s.label} style={{ width: `${s.value}%`, backgroundColor: s.color }} className={cn("h-full first:rounded-l-full", striped && "bar-stripes")} />
      ))}
    </div>
  );
}
