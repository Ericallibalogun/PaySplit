// Didit KYC. Docs: docs.didit.me (standalone APIs, header `x-api-key`).
// 1. Database validation  POST /v3/database-validation/  {issuing_state: "NGA", bvn | national_id}
// 2. Passive liveness     POST /v3/passive-liveness/     multipart user_image
// 3. Face match           POST /v3/face-match/           multipart user_image + ref_image, when the
//                         registry returned the ID photo. Otherwise liveness + database match decide.
// Sandbox keys return static Approved / full_match payloads (no registry calls, no billing).
import "server-only";
import { KycProviderError, type IdMethod, type KycProvider, type Person } from "./provider";

const BASE = () => (process.env.DIDIT_BASE_URL ?? "https://verification.didit.me").replace(/\/$/, "");

async function call<T>(path: string, body: FormData | Record<string, unknown>): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`${BASE()}${path}`, {
    method: "POST",
    headers: { "x-api-key": process.env.DIDIT_API_KEY ?? "", ...(isForm ? {} : { "Content-Type": "application/json" }) },
    body: isForm ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as (T & { detail?: string; message?: string }) | null;
  if (!res.ok || !json) {
    const j = json as { detail?: string; message?: string; error?: unknown; fields_required_by?: unknown } | null;
    // Didit error bodies name fields and services, never the submitted values.
    console.error("[kyc:didit]", path, res.status, JSON.stringify({ detail: j?.detail, error: j?.error, fields_required_by: j?.fields_required_by }).slice(0, 500));
    throw new KycProviderError(j?.detail ?? j?.message ?? `Didit ${res.status}`, res.status, json);
  }
  return json;
}

type DbValidation = {
  database_validation?: {
    status?: string; // Approved | Declined | In Review
    match_type?: string; // full_match | partial_match | no_match
    validations?: { source_data?: Record<string, unknown> }[] | Record<string, { source_data?: Record<string, unknown> }>;
  };
};

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** First registry record in the response (shape varies by service). */
function sourceData(r: DbValidation): Record<string, unknown> {
  const v = r.database_validation?.validations;
  const list = Array.isArray(v) ? v : Object.values(v ?? {});
  return list.find((x) => x?.source_data)?.source_data ?? {};
}

// Nigeria needs the person's name alongside the number. The BVN service also requires the selfie in the
// same request (Didit matches it against the BVN photo), so BVN is validated at the selfie step.
async function validate(method: IdMethod, value: string, person: Person, selfie?: string) {
  let body: FormData | Record<string, unknown>;
  if (method === "bvn") {
    if (!selfie) throw new Error("Didit BVN validation needs the selfie");
    body = new FormData();
    body.append("issuing_state", "NGA");
    body.append("bvn", value);
    body.append("first_name", person.firstName);
    body.append("last_name", person.lastName);
    body.append("selfie", imageFile(selfie), "selfie.jpg");
  } else {
    body = { issuing_state: "NGA", services: ["nga_national_id"], national_id: value, first_name: person.firstName, last_name: person.lastName };
  }
  const r = await call<DbValidation>("/v3/database-validation/", body);
  const dv = r.database_validation;
  if (dv?.status === "Declined" || dv?.match_type === "no_match") throw new KycProviderError("ID not found", 404, null);
  const src = sourceData(r);
  return {
    firstName: str(src.first_name ?? src.firstName ?? src.firstname),
    lastName: str(src.last_name ?? src.lastName ?? src.surname),
    phone: str(src.phone_number ?? src.phone ?? src.mobile) || null,
    photo: str(src.photo ?? src.image ?? src.portrait) || null,
  };
}

function imageFile(base64: string) {
  return new Blob([Buffer.from(base64.replace(/^data:image\/\w+;base64,/, ""), "base64")], { type: "image/jpeg" });
}

export const diditProvider: KycProvider = {
  name: "didit",
  isConfigured: () => Boolean(process.env.DIDIT_API_KEY),
  // Didit has no separate sandbox host: the key decides. DIDIT_SANDBOX=false marks a live key.
  isSandbox: () => process.env.DIDIT_SANDBOX !== "false",

  async lookupId(method, value, person) {
    // BVN can only be checked together with the selfie; the liveness step does it.
    if (method === "bvn") return { firstName: "", lastName: "", phone: null };
    const { firstName, lastName, phone } = await validate(method, value, person);
    return { firstName, lastName, phone };
  },

  async verifySelfie(method, value, selfie, person) {
    const id = await validate(method, value, person, selfie);

    const live = new FormData();
    live.append("user_image", imageFile(selfie), "selfie.jpg");
    live.append("save_api_request", "false");
    const l = await call<{ liveness?: { status?: string; score?: number | null } }>("/v3/passive-liveness/", live);
    if (l.liveness?.status !== "Approved") return { match: false, confidence: l.liveness?.score ?? null, firstName: id.firstName, lastName: id.lastName };

    if (!id.photo) return { match: true, confidence: l.liveness?.score ?? null, firstName: id.firstName, lastName: id.lastName };

    const fm = new FormData();
    fm.append("user_image", imageFile(selfie), "selfie.jpg");
    fm.append("ref_image", imageFile(id.photo), "id.jpg");
    fm.append("save_api_request", "false");
    const m = await call<{ face_match?: { status?: string; score?: number } }>("/v3/face-match/", fm);
    return { match: m.face_match?.status === "Approved", confidence: m.face_match?.score ?? null, firstName: id.firstName, lastName: id.lastName };
  },
};
