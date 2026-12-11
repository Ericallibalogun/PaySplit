// Server environment, validated lazily so pages that don't need a secret still build without it.
import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().url(),
  PAYSTACK_SECRET_KEY: z.string().startsWith("sk_"),
  CRON_SECRET: z.string().min(16),
  SWEEP_SECRET: z.string().min(16),
  APP_URL: z.string().url().default("http://localhost:3000"),
});

export type ServerEnv = z.infer<typeof schema>;

export function env<K extends keyof ServerEnv>(key: K): ServerEnv[K] {
  const parsed = schema.shape[key].safeParse(process.env[key]);
  if (!parsed.success) throw new Error(`Environment variable ${key} is missing or invalid`);
  return parsed.data as ServerEnv[K];
}
