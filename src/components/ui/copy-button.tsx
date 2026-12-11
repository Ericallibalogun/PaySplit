"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({ value, label = "Copy", className }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("rounded-md p-1 text-ink hover:bg-gray-100", className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: the value is still selectable on screen */
        }
      }}
    >
      {done ? <Check className="size-4 text-[#1f8a3b]" /> : <Copy className="size-4" />}
    </button>
  );
}
