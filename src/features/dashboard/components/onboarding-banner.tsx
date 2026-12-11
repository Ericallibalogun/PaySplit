"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, ClipboardList } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import type { SetupProgress } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "Complete Onboarding" banner + "Complete your account setup" progress modal (Figma dashboard variants). */
export function OnboardingBanner({ progress }: { progress: SetupProgress }) {
  const [open, setOpen] = useState(false);
  const setupDone = progress.income && progress.wallet && progress.beneficiary && progress.rule;
  const steps = [
    { label: "Signup Account", sub: "Account created and email verified", done: true, href: null },
    { label: "Complete KYC", sub: "Verify your identity to unlock splitting", done: progress.kyc, href: "/kyc" },
    { label: "Setup Checklist", sub: "Income, wallets, beneficiaries and rules", done: setupDone, href: "/setup" },
  ];
  const pct = Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
  const next = steps.find((s) => !s.done && s.href);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-brand-100 bg-gradient-to-r from-brand-50 to-surface p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-brand-100 text-brand-600">
            <ClipboardList className="size-5" />
          </span>
          <div>
            <p className="font-medium">
              <span className="text-brand-500">Complete</span> Onboarding
            </p>
            <p className="text-sm text-gray-700">
              {progress.kyc ? "Finish your setup checklist to start splitting your salary." : "Verify your account to unlock splitting and get a dedicated account number."}
            </p>
          </div>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} icon={<ArrowRight className="order-last size-4" />}>
          Complete Onboarding
        </Button>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} size="sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-gray-600">Complete Onboarding</p>
            <h2 className="mt-1 text-h3">Complete your account setup</h2>
            <p className="mt-1 text-sm text-gray-600">Finish these steps to start splitting salary automatically.</p>
          </div>
          <ProgressRing pct={pct} />
        </div>
        <ol className="mt-5 space-y-2.5">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3">
              <div>
                <p className="text-sm font-medium">{s.label}</p>
                <p className="text-xs text-gray-600">{s.sub}</p>
              </div>
              {s.done ? (
                <span className="flex size-6 items-center justify-center rounded-full bg-success text-white" aria-label="Done">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              ) : s.href ? (
                <Link href={s.href} className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600">
                  Start
                </Link>
              ) : null}
            </li>
          ))}
        </ol>
        {next ? (
          <Link href={next.href!} className={cn("mt-5 flex h-12 items-center justify-center rounded-field bg-brand-500 font-medium text-white hover:bg-brand-600")}>
            Continue to {next.label}
          </Link>
        ) : null}
      </Modal>
    </>
  );
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-14 shrink-0">
      <svg viewBox="0 0 56 56" className="-rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#ebebeb" strokeWidth="5" />
        <circle cx="28" cy="28" r={r} fill="none" stroke="#33A7F5" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold">{pct}%</span>
    </div>
  );
}
