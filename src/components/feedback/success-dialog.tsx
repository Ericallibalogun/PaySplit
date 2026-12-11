"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Modal } from "@/components/ui";

/** Figma success overlay: sunburst + gradient check badge, title, copy, actions. */
export function SuccessBadge() {
  return (
    <div className="relative mx-auto flex size-40 items-center justify-center">
      <div
        className="absolute inset-0 rounded-full opacity-70"
        style={{ background: "repeating-conic-gradient(from 0deg, #f1f1f1 0deg 10deg, transparent 10deg 24deg)", maskImage: "radial-gradient(circle, black 30%, transparent 70%)" }}
        aria-hidden
      />
      <div className="relative flex size-24 items-center justify-center rounded-full bg-gradient-to-b from-[#0b1620] to-brand-500 shadow-lg">
        <Check className="size-12 text-white" strokeWidth={3.5} />
      </div>
    </div>
  );
}

export function SuccessDialog({ open, onClose, title, description, actions }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; actions: ReactNode }) {
  return (
    <Modal open={open} onClose={onClose} size="sm">
      <div className="text-center">
        <SuccessBadge />
        <h2 className="mt-2 text-h3 font-semibold">{title}</h2>
        {description ? <p className="mt-1 text-sm text-gray-600">{description}</p> : null}
        <div className="-mx-6 mt-6 flex gap-3 border-t border-gray-100 px-6 pt-5">{actions}</div>
      </div>
    </Modal>
  );
}
