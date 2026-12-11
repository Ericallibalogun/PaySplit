// In-app notifications (email via Brevo is added on top of this later).
import { notifications } from "@/server/db/schema";
import type { Executor } from "@/server/ledger/post-entry";

export type NotificationKind = "salary" | "split" | "kyc" | "security" | "system";

export async function notify(ex: Executor, n: { userId: string; kind: NotificationKind; title: string; body: string; href?: string }) {
  await ex.insert(notifications).values(n);
}
