// Supabase Auth on the server (cookie sessions via @supabase/ssr).
// When Supabase isn't configured yet (no env vars), the app runs on mock auth and mock data so the
// screens can still be reviewed; see isBackendConfigured().
import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";

export function isAuthConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** True when real auth AND the database are configured; otherwise pages use the mock fixtures. */
export function isBackendConfigured() {
  return isAuthConfigured() && Boolean(process.env.DATABASE_URL);
}

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there; the proxy refreshes them.
        }
      },
    },
  });
}

/** The signed-in auth user, verified with Supabase (getUser, not getSession). */
export async function getAuthUser() {
  if (!isAuthConfigured()) return null;
  // Request-time only: the Supabase client reads the clock (Date.now) while loading the session, which
  // Cache Components rejects during prerendering.
  await connection();
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}
