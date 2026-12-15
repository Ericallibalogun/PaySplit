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
  const body = (await req.json().catch(() => ({}))) as { method?: "bvn" | "nin"; firstName?: string; lastName?: string; selfie?: boolean };
  const method = body.method === "nin" ? "nin" : "bvn";
  const testId = method === "bvn" ? "22222222222" : "70123456789";
  const person = { firstName: body.firstName ?? "John", lastName: body.lastName ?? "Doe" };
  try {
    if (body.selfie || method === "bvn") {
      // Full selfie step (BVN is only checkable with a selfie). The image is a blank test frame, so a live
      // key will decline it; a sandbox key returns its fixed approval.
      const r = await p.verifySelfie(method, testId, TEST_FRAME, person);
      return Response.json({ provider: p.name, sandbox: p.isSandbox(), method, step: "selfie", ok: true, match: r.match, confidence: r.confidence });
    }
    const r = await p.lookupId(method, testId, person);
    return Response.json({ provider: p.name, sandbox: p.isSandbox(), method, step: "lookup", ok: true, nameReturned: Boolean(r.firstName || r.lastName) });
  } catch (e) {
    const err = e instanceof KycProviderError ? { status: e.status, kind: e.kind, message: e.message.slice(0, 200) } : { message: "unexpected error" };
    return Response.json({ provider: p.name, method, ok: false, error: err });
  }
}

/** 64x64 plain JPEG used as the selfie in the health check. */
const TEST_FRAME = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCABAAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDp6KKK4zuCiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAP/9k=";
