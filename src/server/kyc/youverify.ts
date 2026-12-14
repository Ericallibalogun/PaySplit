// Youverify KYC (sandbox by default). Docs: doc.youverify.co
// POST /v2/api/identity/ng/nin and /v2/api/identity/ng/bvn, header `token: <secret key>`.
// The same call does the lookup and, with validations.selfie, the face match against the ID photo.
import "server-only";
import { KycProviderError, type KycProvider } from "./provider";

const baseUrl = () => (process.env.YOUVERIFY_BASE_URL ?? "https://api.sandbox.youverify.co").replace(/\/$/, "");

type YvData = {
  status?: string; // found | not_found
  firstName?: string;
  lastName?: string;
  mobile?: string;
  phoneNumber?: string;
  selfieValidation?: boolean;
  validations?: { selfie?: { selfieVerification?: { match?: boolean; confidenceLevel?: number } } };
};

async function identity(method: "bvn" | "nin", body: Record<string, unknown>): Promise<YvData> {
  const res = await fetch(`${baseUrl()}/v2/api/identity/ng/${method}`, {
    method: "POST",
    headers: { token: process.env.YOUVERIFY_SECRET_KEY ?? "", "Content-Type": "application/json" },
    body: JSON.stringify({ isSubjectConsent: true, ...body }),
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: YvData } | null;
  if (!res.ok || !json?.data) throw new KycProviderError(json?.message ?? `Youverify ${res.status}`, res.status, json);
  if (json.data.status === "not_found") throw new KycProviderError("ID not found", 404, json);
  return json.data;
}

export const youverifyProvider: KycProvider = {
  name: "youverify",
  isConfigured: () => Boolean(process.env.YOUVERIFY_SECRET_KEY),
  isSandbox: () => baseUrl().includes("sandbox"),

  async lookupId(method, value) {
    const d = await identity(method, { id: value });
    return { firstName: d.firstName ?? "", lastName: d.lastName ?? "", phone: d.mobile ?? d.phoneNumber ?? null };
  },

  async verifySelfie(method, value, selfie) {
    const d = await identity(method, { id: value, validations: { selfie: { image: `data:image/jpeg;base64,${selfie}` } } });
    const v = d.validations?.selfie?.selfieVerification;
    return {
      match: v?.match ?? d.selfieValidation === true,
      confidence: v?.confidenceLevel ?? null,
      firstName: d.firstName ?? "",
      lastName: d.lastName ?? "",
    };
  },
};
