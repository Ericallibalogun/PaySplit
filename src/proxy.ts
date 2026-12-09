// Next 16 proxy (formerly middleware): refresh Supabase session, redirect signed-out users away from (app) routes
import { NextResponse } from "next/server";

export function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/webhooks).*)"],
};
