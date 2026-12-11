// PaySplit database schema (Drizzle, Postgres).
// Money is bigint kobo; percentages are basis points (10000 = 100%).
// Truth about who owns money is the double-entry ledger: journal_entries + journal_lines,
// where every entry's lines sum to zero and balances are sums of lines.
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const kobo = (name: string) => bigint(name, { mode: "bigint" });

export const kycStatus = pgEnum("kyc_status", ["not_started", "pending", "approved", "rejected"]);
export const ledgerAccountKind = pgEnum("ledger_account_kind", ["collection", "wallet", "payouts_in_flight", "external"]);
export const entryKind = pgEnum("entry_kind", ["pay_in", "allocation", "payout", "payout_settled", "payout_reversed", "wallet_move", "fee"]);
export const ruleStatus = pgEnum("rule_status", ["active", "paused"]);
export const ruleValueKind = pgEnum("rule_value_kind", ["fixed", "percentage"]);
export const destinationType = pgEnum("destination_type", ["wallet", "beneficiary"]);
export const runTrigger = pgEnum("run_trigger", ["pay_in", "cron", "manual"]);
export const runStatus = pgEnum("run_status", ["completed", "partial", "nothing_to_do"]);
export const allocationOutcome = pgEnum("allocation_outcome", ["allocated", "skipped_insufficient", "skipped_kyc"]);
export const payoutStatus = pgEnum("payout_status", ["pending", "sending", "success", "failed", "reversed"]);

/** One row per person; id matches the Supabase Auth user id. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),
  country: text("country").notNull().default("NG"),
  employer: text("employer"),
  monthlySalary: kobo("monthly_salary"),
  payday: integer("payday"),
  kycStatus: kycStatus("kyc_status").notNull().default("not_started"),
  kycTier: integer("kyc_tier").notNull().default(0),
  /** Run splits as soon as a pay-in lands (default) rather than waiting for payday. */
  autoSplit: boolean("auto_split").notNull().default(true),
  notificationPrefs: jsonb("notification_prefs"),
  createdAt: createdAt(),
});

/** KYC attempts. NIN/BVN are never stored in full: last 4 digits + provider reference only. */
export const kycChecks = pgTable("kyc_checks", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  method: text("method").notNull(), // bvn | nin | passport | drivers_license | liveness
  idLast4: text("id_last4"),
  providerRef: text("provider_ref"),
  status: kycStatus("status").notNull(),
  result: jsonb("result"),
  createdAt: createdAt(),
}, (t) => [index("kyc_checks_user_idx").on(t.userId)]);

/** Paystack dedicated virtual account the user's salary is paid into. */
export const virtualAccounts = pgTable("virtual_accounts", {
  id: id(),
  userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull().default("paystack"),
  customerCode: text("customer_code").notNull(),
  providerAccountId: text("provider_account_id"),
  bankName: text("bank_name").notNull(),
  accountNumber: text("account_number").notNull().unique(),
  accountName: text("account_name").notNull(),
  createdAt: createdAt(),
});

export const wallets = pgTable("wallets", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  color: text("color").notNull(),
  target: kobo("target"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("wallets_user_idx").on(t.userId)]);

export const beneficiaries = pgTable("beneficiaries", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // account name resolved from the bank
  nickname: text("nickname"),
  bankCode: text("bank_code").notNull(),
  bankName: text("bank_name").notNull(),
  accountNumber: text("account_number").notNull(),
  category: text("category").notNull(),
  narration: text("narration"),
  /** Paystack transfer recipient code, created when the beneficiary is saved. */
  recipientCode: text("recipient_code"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [
  index("beneficiaries_user_idx").on(t.userId),
  uniqueIndex("beneficiaries_user_account_uq").on(t.userId, t.bankCode, t.accountNumber).where(sql`archived_at is null`),
]);

/**
 * Ledger accounts. Each user has one collection account (unallocated "spend" money),
 * one payouts_in_flight account, and one account per wallet. A single shared
 * `external` account (user_id null) is the other side of pay-ins and settled payouts.
 */
export const ledgerAccounts = pgTable("ledger_accounts", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  kind: ledgerAccountKind("kind").notNull(),
  walletId: uuid("wallet_id").references(() => wallets.id),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("ledger_accounts_user_kind_uq").on(t.userId, t.kind).where(sql`wallet_id is null`),
  uniqueIndex("ledger_accounts_wallet_uq").on(t.walletId).where(sql`wallet_id is not null`),
  check("ledger_accounts_wallet_kind", sql`(kind = 'wallet') = (wallet_id is not null)`),
]);

export const journalEntries = pgTable("journal_entries", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  kind: entryKind("kind").notNull(),
  /** Idempotency key: posting the same reference twice is a no-op. */
  reference: text("reference").notNull().unique(),
  description: text("description").notNull(),
  splitRunId: uuid("split_run_id"),
  payoutId: uuid("payout_id"),
  meta: jsonb("meta"),
  createdAt: createdAt(),
}, (t) => [index("journal_entries_user_idx").on(t.userId, t.createdAt)]);

/** Positive amount = debit (money into the account), negative = credit. Lines of an entry sum to zero. */
export const journalLines = pgTable("journal_lines", {
  id: id(),
  entryId: uuid("entry_id").notNull().references(() => journalEntries.id, { onDelete: "cascade" }),
  accountId: uuid("account_id").notNull().references(() => ledgerAccounts.id),
  amount: kobo("amount").notNull(),
}, (t) => [
  index("journal_lines_account_idx").on(t.accountId),
  index("journal_lines_entry_idx").on(t.entryId),
  check("journal_lines_nonzero", sql`amount <> 0`),
]);

export const splitRules = pgTable("split_rules", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  priority: integer("priority").notNull(),
  status: ruleStatus("status").notNull().default("active"),
  valueKind: ruleValueKind("value_kind").notNull(),
  amount: kobo("amount"),
  bps: integer("bps"),
  destinationType: destinationType("destination_type").notNull(),
  walletId: uuid("wallet_id").references(() => wallets.id),
  beneficiaryId: uuid("beneficiary_id").references(() => beneficiaries.id),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("split_rules_user_idx").on(t.userId),
  check("split_rules_value", sql`(value_kind = 'fixed' and amount > 0 and bps is null) or (value_kind = 'percentage' and bps between 1 and 10000 and amount is null)`),
  check("split_rules_destination", sql`(destination_type = 'wallet' and wallet_id is not null and beneficiary_id is null) or (destination_type = 'beneficiary' and beneficiary_id is not null and wallet_id is null)`),
]);

/** One run per user per pay cycle: the unique key is what stops double runs. */
export const splitRuns = pgTable("split_runs", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  cycleKey: text("cycle_key").notNull(), // e.g. 2026-12
  trigger: runTrigger("trigger").notNull(),
  payInEntryId: uuid("pay_in_entry_id").references(() => journalEntries.id),
  gross: kobo("gross").notNull(),
  allocated: kobo("allocated").notNull(),
  remainder: kobo("remainder").notNull(),
  status: runStatus("status").notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("split_runs_user_cycle_uq").on(t.userId, t.cycleKey)]);

/** What each rule did in a run (kept even when a rule was skipped). */
export const splitAllocations = pgTable("split_allocations", {
  id: id(),
  runId: uuid("run_id").notNull().references(() => splitRuns.id, { onDelete: "cascade" }),
  ruleId: uuid("rule_id").notNull().references(() => splitRules.id),
  ruleName: text("rule_name").notNull(),
  amount: kobo("amount").notNull(),
  outcome: allocationOutcome("outcome").notNull(),
}, (t) => [index("split_allocations_run_idx").on(t.runId)]);

/** Bank transfers to beneficiaries. The Paystack reference is fixed before the first call, so retries can't pay twice. */
export const payouts = pgTable("payouts", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  runId: uuid("run_id").references(() => splitRuns.id),
  beneficiaryId: uuid("beneficiary_id").notNull().references(() => beneficiaries.id),
  amount: kobo("amount").notNull(),
  reference: text("reference").notNull().unique(),
  status: payoutStatus("status").notNull().default("pending"),
  transferCode: text("transfer_code"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("payouts_status_idx").on(t.status, t.updatedAt), check("payouts_amount_positive", sql`amount > 0`)]);

/** Raw provider webhooks, stored once. Replays hit the unique key and change nothing. */
export const webhookEvents = pgTable("webhook_events", {
  id: id(),
  provider: text("provider").notNull(),
  eventKey: text("event_key").notNull(),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull(),
  receivedAt: createdAt(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  error: text("error"),
}, (t) => [uniqueIndex("webhook_events_provider_key_uq").on(t.provider, t.eventKey)]);

export const notifications = pgTable("notifications", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // salary | split | kyc | security | system
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)]);
