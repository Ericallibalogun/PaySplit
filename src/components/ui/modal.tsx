"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Accessible dialog built on <dialog>. Used for create sheets, confirmations and success overlays. */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
  side,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: ReactNode;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
  /** "right" renders as a full-height side sheet (Figma: Transaction Details). */
  side?: "right";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    // Close on unmount or when the route is hidden: with Cache Components, Next keeps the previous page
    // mounted inside a hidden <Activity>, and a dialog left open there still makes the new page inert.
    return () => {
      if (d.open) d.close();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px]",
        side === "right"
          ? "my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-[480px]"
          : cn("m-auto w-[calc(100%-2rem)] rounded-card", size === "sm" ? "max-w-sm" : size === "lg" ? "max-w-2xl" : "max-w-lg"),
      )}
    >
      {open ? (
        <div className="p-6">
          {title ? (
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-h3 font-semibold">{title}</h2>
                {description ? <p className="mt-1 text-sm text-gray-600">{description}</p> : null}
              </div>
              <button type="button" onClick={onClose} className="rounded-full p-1.5 text-gray-600 hover:bg-gray-100" aria-label="Close">
                <X className="size-5" />
              </button>
            </div>
          ) : null}
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
