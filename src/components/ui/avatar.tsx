import { cn, initials } from "@/lib/utils";

export function Avatar({ name, color, className }: { name: string; color?: string; className?: string }) {
  return (
    <span
      className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white", className)}
      style={{ background: color ?? "var(--color-brand-500)" }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
