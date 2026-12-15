import { LogoMark } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Pulsing PaySplit mark with a soft ring. Used for page loads and blocking waits (payments, KYC). */
export function LogoLoader({ label = "Loading", className, size = "md" }: { label?: string; className?: string; size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-10" : "size-14";
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center justify-center gap-4", className)}>
      <div className={cn("relative grid place-items-center", box)}>
        <span aria-hidden className="absolute inset-0 rounded-full bg-brand-500/30 motion-safe:animate-logo-ring" />
        <LogoMark className={cn("relative motion-safe:animate-logo-pulse", box)} />
      </div>
      <p className="text-sm text-gray-700">{label}</p>
    </div>
  );
}

/** Full-screen blocking overlay with the logo loader, for waits the user shouldn't click through. */
export function LogoOverlay({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-white/80 backdrop-blur-sm">
      <LogoLoader label={label} />
    </div>
  );
}
