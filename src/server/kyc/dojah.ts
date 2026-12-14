// Dojah KYC (sandbox by default). Docs: docs.dojah.io/api-reference
// Lookups: GET /api/v1/kyc/bvn/full?bvn=, GET /api/v1/kyc/nin?nin=
// Selfie match: POST /api/v1/kyc/bvn/verify, POST /api/v1/kyc/nin/verify
import "server-only";
import { KycProviderError, type KycProvider } from "./provider";

const baseUrl = () => (process.env.DOJAH_BASE_URL ?? "https://sandbox.dojah.io").replace(/\/$/, "");

async function dojah<T>(path: string, init: { method?: "GET" | "POST"; query?: Record<string, string>; body?: unknown } = {}): Promise<T> {
  const url = new URL(`${baseUrl()}${path}`);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: { AppId: process.env.DOJAH_APP_ID ?? "", Authorization: process.env.DOJAH_SECRET_KEY ?? "", "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { entity?: T; error?: string } | null;
  if (!res.ok || !json?.entity) throw new KycProviderError(json?.error ?? `Dojah ${res.status}`, res.status, json);
  return json.entity;
}

export const dojahProvider: KycProvider = {
  name: "dojah",
  isConfigured: () => Boolean(process.env.DOJAH_APP_ID && process.env.DOJAH_SECRET_KEY),
  isSandbox: () => baseUrl().includes("sandbox"),

  async lookupId(method, value) {
    if (method === "bvn") {
      const e = await dojah<{ first_name?: string; last_name?: string; phone_number1?: string }>("/api/v1/kyc/bvn/full", { query: { bvn: value } });
      return { firstName: e.first_name ?? "", lastName: e.last_name ?? "", phone: e.phone_number1 ?? null };
    }
    const e = await dojah<{ first_name?: string; last_name?: string; phone_number?: string }>("/api/v1/kyc/nin", { query: { nin: value } });
    return { firstName: e.first_name ?? "", lastName: e.last_name ?? "", phone: e.phone_number ?? null };
  },

  async verifySelfie(method, value, selfie) {
    type Entity = { first_name?: string; last_name?: string; firstname?: string; surname?: string; selfie_verification?: { match?: boolean; confidence_value?: number } };
    const e = await dojah<Entity>(`/api/v1/kyc/${method}/verify`, { method: "POST", body: { [method]: value, selfie_image: selfie, threshold: 80 } });
    return {
      match: e.selfie_verification?.match === true,
      confidence: e.selfie_verification?.confidence_value ?? null,
      firstName: e.first_name ?? e.firstname ?? "",
      lastName: e.last_name ?? e.surname ?? "",
    };
  },
};
