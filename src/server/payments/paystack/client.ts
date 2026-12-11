// Minimal typed Paystack REST client (test mode). Amounts are kobo on both sides.
import "server-only";
import { env } from "@/lib/env";

const BASE = "https://api.paystack.co";

export class PaystackError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message);
  }
}

export async function paystack<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${env("PAYSTACK_SECRET_KEY")}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body, (_, v) => (typeof v === "bigint" ? Number(v) : v)),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status) throw new PaystackError(json?.message ?? `Paystack ${res.status}`, res.status, json);
  return json.data as T;
}
