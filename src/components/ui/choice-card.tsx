"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Radio card (Figma: Nigeria Identity / International ID, Move to Wallet / Send to Beneficiary). */
export function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  icon,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-field border p-3 transition-colors",
        checked ? "border-ink bg-surface" : "border-gray-150 bg-surface hover:border-gray-300",
      )}
    >
      {icon ? <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100">{icon}</span> : null}
      <span className="flex-1">
        <span className="block text-sm font-medium text-ink">{title}</span>
        {description ? <span className="block text-xs text-gray-600">{description}</span> : null}
      </span>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2", checked ? "border-ink" : "border-gray-300")} aria-hidden>
        {checked ? <span className="size-2.5 rounded-full bg-ink" /> : null}
      </span>
    </label>
  );
}
