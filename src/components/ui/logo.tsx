import Link from "next/link";
import { cn } from "@/lib/utils";

/** PaySplit mark: a circle split by a diagonal (Figma logo). */
export function LogoMark({ className, tone = "brand" }: { className?: string; tone?: "brand" | "ink" | "white" }) {
  const fill = tone === "ink" ? "#000" : tone === "white" ? "#fff" : "#33A7F5";
  const cut = tone === "white" ? "#000" : "#fff";
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7", className)} aria-hidden>
      <circle cx="16" cy="16" r="14" fill={fill} />
      <path d="M6 27 27 5" stroke={cut} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ dark, href = "/", className }: { dark?: boolean; href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 text-base font-semibold", dark ? "text-white" : "text-ink", className)}>
      <LogoMark />
      Paysplit
    </Link>
  );
}
