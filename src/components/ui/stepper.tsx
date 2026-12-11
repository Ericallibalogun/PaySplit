import { Check, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Vertical onboarding stepper (Figma KYC left panel). */
export function VerticalStepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="space-y-5 text-center">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex flex-col items-center gap-1.5" aria-current={active ? "step" : undefined}>
            {done ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-ink text-white">
                <Check className="size-3" strokeWidth={3} />
              </span>
            ) : active ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-brand-500 text-white">
                <Check className="size-3" strokeWidth={3} />
              </span>
            ) : (
              <CircleCheck className="size-5 text-gray-400" />
            )}
            <span className={cn("text-base", active ? "font-medium text-brand-500" : "text-gray-700")}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Horizontal icon stepper (Figma Setup Checklist modal). */
export function HorizontalStepper({ steps, current }: { steps: { label: string; sub: string; icon: React.ReactNode }[]; current: number }) {
  return (
    <ol className="flex items-start justify-between">
      {steps.map((s, i) => {
        const reached = i <= current;
        return (
          <li key={s.label} className="relative flex flex-1 flex-col items-center text-center" aria-current={i === current ? "step" : undefined}>
            {i > 0 ? (
              <span className={cn("absolute top-4 right-1/2 h-px w-full -translate-x-4", reached ? "bg-brand-500" : "bg-gray-200")} aria-hidden />
            ) : null}
            <span
              className={cn(
                "relative z-10 flex size-8 items-center justify-center rounded-lg border",
                reached ? "border-brand-200 bg-brand-100 text-brand-600" : "border-gray-200 bg-surface text-gray-400",
              )}
            >
              {s.icon}
            </span>
            <span className="mt-1.5 text-sm font-medium text-ink">{s.label}</span>
            <span className="text-[11px] text-gray-600">{s.sub}</span>
          </li>
        );
      })}
    </ol>
  );
}
