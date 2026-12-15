// Operator health check for the KYC provider: runs one lookup with a fixed test identity and returns
// only the provider name and outcome. Protected by BACKEND_SECRET; never echoes keys or ID numbers.
import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { KycProviderError, kycProvider } from "@/server/kyc/provider";

function authorized(req: Request) {
  const secret = process.env.BACKEND_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function POST(req: Request) {
  await connection();
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const p = await kycProvider();
  if (!p) return Response.json({ provider: null, ok: false, detail: "no KYC provider configured" });
  const body = (await req.json().catch(() => ({}))) as { method?: "bvn" | "nin"; firstName?: string; lastName?: string };
  const method = body.method === "nin" ? "nin" : "bvn";
  const testId = method === "bvn" ? "22222222222" : "70123456789";
  try {
    const r = await p.lookupId(method, testId, { firstName: body.firstName ?? "John", lastName: body.lastName ?? "Doe" });
    return Response.json({ provider: p.name, sandbox: p.isSandbox(), method, ok: true, nameReturned: Boolean(r.firstName || r.lastName) });
  } catch (e) {
    const err = e instanceof KycProviderError ? { status: e.status, kind: e.kind, message: e.message.slice(0, 200) } : { message: "unexpected error" };
    return Response.json({ provider: p.name, method, ok: false, error: err });
  }
}
