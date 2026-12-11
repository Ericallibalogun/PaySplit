// Dojah KYC client (sandbox by default). Docs: docs.dojah.io/api-reference
// Lookups: GET /api/v1/kyc/bvn/full?bvn=, GET /api/v1/kyc/nin?nin=
// Selfie match (liveness): POST /api/v1/kyc/bvn/verify, POST /api/v1/kyc/nin/verify
import "server-only";

export class DojahError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message);
  }
}

export function isDojahConfigured() {
  return Boolean(process.env.DOJAH_APP_ID && process.env.DOJAH_SECRET_KEY);
}

export function dojahBaseUrl() {
  return (process.env.DOJAH_BASE_URL ?? "https://sandbox.dojah.io").replace(/\/$/, "");
}

export const isDojahSandbox = () => dojahBaseUrl().includes("sandbox");

async function dojah<T>(path: string, init: { method?: "GET" | "POST"; query?: Record<string, string>; body?: unknown } = {}): Promise<T> {
  const url = new URL(`${dojahBaseUrl()}${path}`);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: { AppId: process.env.DOJAH_APP_ID ?? "", Authorization: process.env.DOJAH_SECRET_KEY ?? "", "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { entity?: T; error?: string } | null;
  if (!res.ok || !json?.entity) throw new DojahError(json?.error ?? `Dojah ${res.status}`, res.status, json);
  return json.entity;
}

/** The fields PaySplit uses from either ID. Nothing else from the response is kept. */
export type IdentityRecord = { firstName: string; lastName: string; phone: string | null };

export type IdMethod = "bvn" | "nin";

export async function lookupId(method: IdMethod, value: string): Promise<IdentityRecord> {
  if (method === "bvn") {
    const e = await dojah<{ first_name?: string; last_name?: string; phone_number1?: string }>("/api/v1/kyc/bvn/full", { query: { bvn: value } });
    return { firstName: e.first_name ?? "", lastName: e.last_name ?? "", phone: e.phone_number1 ?? null };
  }
  const e = await dojah<{ first_name?: string; last_name?: string; phone_number?: string }>("/api/v1/kyc/nin", { query: { nin: value } });
  return { firstName: e.first_name ?? "", lastName: e.last_name ?? "", phone: e.phone_number ?? null };
}

export type SelfieResult = { match: boolean; confidence: number | null; firstName: string; lastName: string };

/** Matches a selfie against the photo on the BVN/NIN record. `selfie` is base64 without the data: prefix. */
export async function verifySelfie(method: IdMethod, value: string, selfie: string, threshold = 80): Promise<SelfieResult> {
  type Entity = {
    first_name?: string;
    last_name?: string;
    firstname?: string;
    surname?: string;
    selfie_verification?: { match?: boolean; confidence_value?: number };
  };
  const e = await dojah<Entity>(`/api/v1/kyc/${method}/verify`, { method: "POST", body: { [method]: value, selfie_image: selfie, threshold } });
  return {
    match: e.selfie_verification?.match === true,
    confidence: e.selfie_verification?.confidence_value ?? null,
    firstName: e.first_name ?? e.firstname ?? "",
    lastName: e.last_name ?? e.surname ?? "",
  };
}

export function maskPhone(phone: string | null) {
  const d = (phone ?? "").replace(/\D/g, "");
  return d.length >= 2 ? `*******${d.slice(-2)}` : "your registered number";
}
