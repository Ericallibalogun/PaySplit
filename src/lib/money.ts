// Money helpers. All amounts are integer kobo (bigint-safe numbers are fine for display;
// the ledger will use bigint). Percentages are basis points (10000 = 100%).

export type Kobo = number;
export type BasisPoints = number;

const ngn = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Deterministic compact format (Intl compact output differs between Node and browsers, breaking hydration). */
function compact(naira: number): string {
  const units: [number, string][] = [[1e9, "B"], [1e6, "M"], [1e3, "K"]];
  for (const [n, u] of units) {
    if (naira >= n) {
      const v = naira / n;
      return `₦${(Math.round(v * 10) / 10).toString()}${u}`;
    }
  }
  return `₦${Math.round(naira)}`;
}

/** 12345600 -> "₦123,456.00" */
export function formatNaira(kobo: Kobo, opts: { compact?: boolean; sign?: boolean } = {}): string {
  const value = kobo / 100;
  const text = opts.compact ? compact(Math.abs(value)) : ngn.format(Math.abs(value));
  if (opts.sign) return `${kobo < 0 ? "−" : "+"}${text}`;
  return kobo < 0 ? `−${text}` : text;
}

/** Parse a user-typed naira string ("150,000.50") into kobo. Returns null if invalid. */
export function parseNaira(input: string): Kobo | null {
  const clean = input.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  const [whole, frac = ""] = clean.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** 2500 -> "25%" */
export function formatBps(bps: BasisPoints): string {
  const pct = bps / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(2)}%`;
}

/** Share of `part` in `whole` as basis points, floored. */
export function toBps(part: Kobo, whole: Kobo): BasisPoints {
  if (whole <= 0) return 0;
  return Math.floor((part * 10000) / whole);
}
