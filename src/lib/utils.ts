// Small shared helpers.

type ClassValue = string | boolean | null | undefined | 0 | 0n;

/** Join class names, dropping falsy values. */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Format an ISO date for display, e.g. "12 Dec 2026". */
export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
    ...opts,
  }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return formatDate(iso, { hour: "numeric", minute: "2-digit" });
}

/** "Good morning" etc. in Lagos time. */
export function greeting(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-NG", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(now),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/** Mask all but the last 4 digits of an account number. */
export function maskAccount(nuban: string): string {
  return `•••• ${nuban.slice(-4)}`;
}

/** 1 -> "1st", 22 -> "22nd" (payday selects). */
export const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
