// KYC provider interface. PaySplit needs two calls from any provider: look an ID up, and match a selfie
// against the photo on that ID. Pick one with KYC_PROVIDER=didit|youverify|dojah; by default the first
// provider whose keys are set wins (Didit, Youverify, then Dojah).
import "server-only";

export type IdMethod = "bvn" | "nin";

/** The fields PaySplit uses from an ID record. Nothing else from the response is kept. */
export type IdentityRecord = { firstName: string; lastName: string; phone: string | null };

export type SelfieResult = { match: boolean; confidence: number | null; firstName: string; lastName: string };

export interface KycProvider {
  name: "didit" | "youverify" | "dojah";
  isConfigured(): boolean;
  /** Sandboxes return fixed test identities, so the name check against the profile is skipped there. */
  isSandbox(): boolean;
  lookupId(method: IdMethod, value: string): Promise<IdentityRecord>;
  /** `selfie` is base64 JPEG without the data: prefix. */
  verifySelfie(method: IdMethod, value: string, selfie: string): Promise<SelfieResult>;
}

/** Provider HTTP error. 400/404 mean "no such ID"; anything else is an outage. */
export class KycProviderError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message);
  }
}

export function maskPhone(phone: string | null) {
  const d = (phone ?? "").replace(/\D/g, "");
  return d.length >= 2 ? `*******${d.slice(-2)}` : "your registered number";
}

/** The configured KYC provider, or null (demo mode). */
export async function kycProvider(): Promise<KycProvider | null> {
  const { diditProvider } = await import("./didit");
  const { youverifyProvider } = await import("./youverify");
  const { dojahProvider } = await import("./dojah");
  const all = [diditProvider, youverifyProvider, dojahProvider];
  const wanted = process.env.KYC_PROVIDER;
  if (wanted) return all.find((p) => p.name === wanted && p.isConfigured()) ?? null;
  return all.find((p) => p.isConfigured()) ?? null;
}
