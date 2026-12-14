// Domain view models shared by UI and data layer. Money is kobo, percentages are basis points.
import type { BasisPoints, Kobo } from "./money";

export type KycStatus = "not_started" | "pending" | "approved" | "rejected";

export type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  employer: string | null;
  monthlySalary: Kobo | null;
  payday: number | null; // day of month
  kycStatus: KycStatus;
  kycTier: 0 | 1 | 2;
  setupProgress: SetupProgress;
};

export type SetupStepId = "kyc" | "income" | "wallet" | "beneficiary" | "rule";
export type SetupProgress = Record<SetupStepId, boolean>;

export type VirtualAccount = {
  bankName: string;
  accountNumber: string;
  accountName: string;
  balance: Kobo; // unallocated / spend balance
  /** Test mode without Paystack Dedicated NUBAN: salary is paid in through Paystack test checkout. */
  testFunding?: { simulated: boolean; suggestedAmount: Kobo };
};

export type WalletCategory = "savings" | "emergency" | "rent" | "investment" | "travel" | "education" | "other";

export type Wallet = {
  id: string;
  name: string;
  category: WalletCategory;
  color: string;
  balance: Kobo;
  target: Kobo | null;
  ruleId: string | null;
  createdAt: string;
};

export type BeneficiaryCategory = "family" | "bills" | "loan" | "charity" | "business" | "other";

export type Beneficiary = {
  id: string;
  name: string; // resolved account name
  nickname: string | null;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  category: BeneficiaryCategory;
  narration: string | null;
  ruleId: string | null;
  nextSplitDate: string | null;
  totalSent: Kobo;
  createdAt: string;
};

export type RuleStatus = "active" | "paused";
export type RuleValue = { kind: "fixed"; amount: Kobo } | { kind: "percentage"; bps: BasisPoints };
export type Destination = { type: "wallet"; walletId: string } | { type: "beneficiary"; beneficiaryId: string };

export type SplitRule = {
  id: string;
  name: string;
  priority: number; // 1 = runs first
  status: RuleStatus;
  value: RuleValue;
  destination: Destination;
  destinationName: string;
  condition: string | null; // e.g. employer name (Figma "Condition")
  lastRunAt: string | null;
  createdAt: string;
};

export type TxDirection = "credit" | "debit";
export type TxKind = "salary" | "wallet_allocation" | "wallet_move" | "transfer" | "withdrawal" | "fee";
export type TxStatus = "successful" | "pending" | "failed";

export type Transaction = {
  id: string;
  reference: string;
  kind: TxKind;
  direction: TxDirection;
  status: TxStatus;
  amount: Kobo;
  description: string;
  counterparty: string;
  /** Category of the destination (wallet or beneficiary category label), shown as a chip in tables. */
  category: string;
  /** Wallet or beneficiary id the money moved to/from, if any. */
  destinationId: string | null;
  ruleName: string | null;
  createdAt: string;
  failureReason?: string;
};

export type NotificationKind = "salary" | "split" | "kyc" | "security" | "system";
export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  href?: string;
};

export type CashFlowPoint = { month: string; wallets: Kobo; beneficiaries: Kobo };

export type DashboardSummary = {
  unallocated: Kobo;
  allocatedThisCycle: Kobo;
  allocationBps: BasisPoints;
  totalInWallets: Kobo;
  nextSplitDate: string | null;
  cashFlow: CashFlowPoint[];
  partition: { spend: Kobo; wallets: Kobo; beneficiaries: Kobo };
};

export type NotificationChannel = "push" | "sms" | "email";
export type NotificationEvent = "salaryReceived" | "splitCompleted" | "splitFailed" | "security";
/** Figma Profile & Setting: Push / SMS / Email tabs, each with its own event toggles. */
export type NotificationPrefs = Record<NotificationChannel, Record<NotificationEvent, boolean>>;

export type Device = { id: string; name: string; location: string; lastActive: string; current: boolean };

export type Bank = { code: string; name: string };
