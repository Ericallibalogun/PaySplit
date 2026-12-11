"use client";

import { cn } from "@/lib/utils";

/** Pill tab switcher (Figma: All / Active / Paused, Wallet / Beneficiary). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** sm = compact bordered filter used in table toolbars (Figma: All / Active / Paused). */
  size?: "md" | "sm";
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex", size === "sm" ? "rounded-lg border border-gray-150 bg-surface p-0.5" : "rounded-full bg-gray-100 p-1")}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "font-medium transition-colors",
            size === "sm" ? "rounded-md px-2.5 py-1 text-xs" : "rounded-full px-4 py-1.5 text-sm",
            value === o.value ? (size === "sm" ? "bg-gray-100 text-ink" : "bg-surface text-ink shadow-sm") : "text-gray-600 hover:text-ink",
          )}
        >
          {o.label}
          {o.count !== undefined ? <span className="ml-1.5 text-xs text-gray-500">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
