// Email links (password recovery, and sign-up confirmation if the link template is used):
// exchanges the token for a session, then sends the user on. Set the Supabase email template link to
// {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/server/auth/supabase";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const code = url.searchParams.get("code");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const nextParam = url.searchParams.get("next") ?? "/dashboard";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard"; // no open redirects
  const sb = await supabaseServer();
  const { error } = tokenHash && type ? await sb.auth.verifyOtp({ type, token_hash: tokenHash }) : code ? await sb.auth.exchangeCodeForSession(code) : { error: new Error("missing token") };
  if (error) return NextResponse.redirect(new URL("/forgot-password?expired=1", req.url));
  return NextResponse.redirect(new URL(next, req.url));
}
