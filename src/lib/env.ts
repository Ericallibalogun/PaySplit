// Server environment, validated lazily so pages that don't need a secret still build without it.
import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().url(),
  PAYSTACK_SECRET_KEY: z.string().startsWith("sk_"),
  BACKEND_SECRET: z.string().min(16),
  BACKEND_URL: z.string().url(),
  APP_URL: z.string().url().default("http://localhost:3000"),
});

export type ServerEnv = z.infer<typeof schema>;

export function env<K extends keyof ServerEnv>(key: K): ServerEnv[K] {
  const parsed = schema.shape[key].safeParse(cleanEnv(key));
  if (!parsed.success) throw new Error(`Environment variable ${key} is missing or invalid`);
  return parsed.data as ServerEnv[K];
}

/** process.env value without the stray spaces, newlines and quotes that come along when a key is pasted. */
export function cleanEnv(key: string): string | undefined {
  const v = process.env[key]?.trim().replace(/^["']|["']$/g, "").trim();
  return v || undefined;
}

/** True when the Paystack key is a test key (enables test-only flows such as checkout salary funding). */
export const isPaystackTestMode = () => (cleanEnv("PAYSTACK_SECRET_KEY") ?? "").startsWith("sk_test_");
