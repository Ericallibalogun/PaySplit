// Static demo data for the UI-first build. Replaced by Supabase/Drizzle queries later.
import type {
  AppNotification,
  Bank,
  Beneficiary,
  CashFlowPoint,
  Device,
  NotificationPrefs,
  SplitRule,
  Transaction,
  User,
  VirtualAccount,
  Wallet,
} from "@/lib/types";

const naira = (n: number) => Math.round(n * 100);

export const user: User = {
  id: "usr_01",
  firstName: "Tobi",
  lastName: "Adeyemi",
  email: "tobi.adeyemi@example.com",
  phone: "+2348031234567",
  employer: "Apex Digital Solutions Ltd",
  monthlySalary: naira(650_000),
  payday: 25,
  kycStatus: "approved",
  kycTier: 2,
  setupProgress: { kyc: true, income: true, wallet: true, beneficiary: true, rule: true },
};

export const virtualAccount: VirtualAccount = {
  bankName: "Wema Bank",
  accountNumber: "7821604439",
  accountName: "PaySplit / Tobi Adeyemi",
  balance: naira(182_000),
};

export const wallets: Wallet[] = [
  { id: "wal_emergency", name: "Emergency Fund", category: "emergency", color: "#33A7F5", balance: naira(420_000), target: naira(1_500_000), ruleId: "rul_emergency", createdAt: "2026-06-02T09:00:00Z" },
  { id: "wal_rent", name: "Rent 2027", category: "rent", color: "#FF9538", balance: naira(780_000), target: naira(1_800_000), ruleId: "rul_rent", createdAt: "2026-06-02T09:05:00Z" },
  { id: "wal_travel", name: "December Detty", category: "travel", color: "#34C759", balance: naira(135_500), target: naira(400_000), ruleId: "rul_travel", createdAt: "2026-08-14T12:00:00Z" },
  { id: "wal_invest", name: "Investments", category: "investment", color: "#1F6493", balance: naira(96_000), target: null, ruleId: null, createdAt: "2026-10-01T08:00:00Z" },
];

export const beneficiaries: Beneficiary[] = [
  { id: "ben_mum", name: "FOLASADE ADEYEMI", nickname: "Mum", bankCode: "058", bankName: "GTBank", accountNumber: "0123456789", category: "family", narration: "Monthly upkeep", ruleId: "rul_mum", nextSplitDate: "2026-12-25T06:00:00Z", totalSent: naira(400_000), createdAt: "2026-06-02T09:10:00Z" },
  { id: "ben_coop", name: "APEX STAFF COOPERATIVE", nickname: "Cooperative", bankCode: "033", bankName: "UBA", accountNumber: "1029384756", category: "loan", narration: "Coop contribution", ruleId: "rul_coop", nextSplitDate: "2026-12-25T06:00:00Z", totalSent: naira(150_000), createdAt: "2026-07-10T10:00:00Z" },
  { id: "ben_church", name: "RCCG CHAPEL OF GRACE", nickname: "Tithe", bankCode: "011", bankName: "First Bank", accountNumber: "3056781234", category: "charity", narration: "Tithe", ruleId: null, nextSplitDate: null, totalSent: naira(65_000), createdAt: "2026-09-01T10:00:00Z" },
];

export const rules: SplitRule[] = [
  { id: "rul_rent", name: "Rent savings", priority: 1, status: "active", value: { kind: "percentage", bps: 2000 }, destination: { type: "wallet", walletId: "wal_rent" }, destinationName: "Rent 2027", condition: "Apex Digital Solutions Ltd", lastRunAt: "2026-11-25T06:02:00Z", createdAt: "2026-06-02T09:20:00Z" },
  { id: "rul_mum", name: "Mum's upkeep", priority: 2, status: "active", value: { kind: "fixed", amount: naira(80_000) }, destination: { type: "beneficiary", beneficiaryId: "ben_mum" }, destinationName: "Mum", condition: "Apex Digital Solutions Ltd", lastRunAt: "2026-11-25T06:02:00Z", createdAt: "2026-06-02T09:25:00Z" },
  { id: "rul_emergency", name: "Emergency fund", priority: 3, status: "active", value: { kind: "percentage", bps: 1000 }, destination: { type: "wallet", walletId: "wal_emergency" }, destinationName: "Emergency Fund", condition: null, lastRunAt: "2026-11-25T06:02:00Z", createdAt: "2026-06-02T09:30:00Z" },
  { id: "rul_coop", name: "Cooperative", priority: 4, status: "active", value: { kind: "fixed", amount: naira(30_000) }, destination: { type: "beneficiary", beneficiaryId: "ben_coop" }, destinationName: "Cooperative", condition: null, lastRunAt: "2026-11-25T06:03:00Z", createdAt: "2026-07-10T10:05:00Z" },
  { id: "rul_travel", name: "December trip", priority: 5, status: "paused", value: { kind: "percentage", bps: 500 }, destination: { type: "wallet", walletId: "wal_travel" }, destinationName: "December Detty", condition: null, lastRunAt: "2026-10-25T06:03:00Z", createdAt: "2026-08-14T12:05:00Z" },
];

export const transactions: Transaction[] = [
  { id: "txn_1001", reference: "PS-20261125-SAL-8812", kind: "salary", direction: "credit", status: "successful", amount: naira(650_000), description: "Salary — November", counterparty: "Apex Digital Solutions Ltd", category: "Salary", destinationId: null, ruleName: null, createdAt: "2026-11-25T05:58:00Z" },
  { id: "txn_1002", reference: "PS-20261125-RUL-rent", kind: "wallet_allocation", direction: "debit", status: "successful", amount: naira(130_000), description: "Split to Rent 2027", counterparty: "Rent 2027", category: "Rent & Housing", destinationId: "wal_rent", ruleName: "Rent savings", createdAt: "2026-11-25T06:02:00Z" },
  { id: "txn_1003", reference: "PS-20261125-RUL-mum", kind: "transfer", direction: "debit", status: "successful", amount: naira(80_000), description: "Transfer to Mum", counterparty: "FOLASADE ADEYEMI · GTBank", category: "Family", destinationId: "ben_mum", ruleName: "Mum's upkeep", createdAt: "2026-11-25T06:02:00Z" },
  { id: "txn_1004", reference: "PS-20261125-RUL-emerg", kind: "wallet_allocation", direction: "debit", status: "successful", amount: naira(65_000), description: "Split to Emergency Fund", counterparty: "Emergency Fund", category: "Emergency", destinationId: "wal_emergency", ruleName: "Emergency fund", createdAt: "2026-11-25T06:02:00Z" },
  { id: "txn_1005", reference: "PS-20261125-RUL-coop", kind: "transfer", direction: "debit", status: "failed", amount: naira(30_000), description: "Transfer to Cooperative", counterparty: "APEX STAFF COOPERATIVE · UBA", category: "Loan / Cooperative", destinationId: "ben_coop", ruleName: "Cooperative", createdAt: "2026-11-25T06:03:00Z", failureReason: "Destination bank unavailable. We'll retry on the next sweep." },
  { id: "txn_1006", reference: "PS-20261126-RTY-coop", kind: "transfer", direction: "debit", status: "successful", amount: naira(30_000), description: "Retry: transfer to Cooperative", counterparty: "APEX STAFF COOPERATIVE · UBA", category: "Loan / Cooperative", destinationId: "ben_coop", ruleName: "Cooperative", createdAt: "2026-11-25T06:18:00Z" },
  { id: "txn_1010", reference: "PS-20261130-MOV-emerg", kind: "wallet_move", direction: "credit", status: "successful", amount: naira(20_000), description: "Moved from Emergency Fund", counterparty: "Emergency Fund", category: "Emergency", destinationId: "wal_emergency", ruleName: null, createdAt: "2026-11-30T10:15:00Z" },
  { id: "txn_1007", reference: "PS-20261202-WDL-0091", kind: "withdrawal", direction: "debit", status: "pending", amount: naira(25_000), description: "Withdrawal to bank", counterparty: "Own account · Access Bank", category: "Withdrawal", destinationId: null, ruleName: null, createdAt: "2026-12-02T14:11:00Z" },
  { id: "txn_0901", reference: "PS-20261025-SAL-7720", kind: "salary", direction: "credit", status: "successful", amount: naira(650_000), description: "Salary — October", counterparty: "Apex Digital Solutions Ltd", category: "Salary", destinationId: null, ruleName: null, createdAt: "2026-10-25T05:57:00Z" },
  { id: "txn_0902", reference: "PS-20261025-RUL-rent", kind: "wallet_allocation", direction: "debit", status: "successful", amount: naira(130_000), description: "Split to Rent 2027", counterparty: "Rent 2027", category: "Rent & Housing", destinationId: "wal_rent", ruleName: "Rent savings", createdAt: "2026-10-25T06:01:00Z" },
  { id: "txn_0903", reference: "PS-20261025-RUL-mum", kind: "transfer", direction: "debit", status: "successful", amount: naira(80_000), description: "Transfer to Mum", counterparty: "FOLASADE ADEYEMI · GTBank", category: "Family", destinationId: "ben_mum", ruleName: "Mum's upkeep", createdAt: "2026-10-25T06:01:00Z" },
  { id: "txn_0904", reference: "PS-20261025-RUL-travel", kind: "wallet_allocation", direction: "debit", status: "successful", amount: naira(32_500), description: "Split to December Detty", counterparty: "December Detty", category: "Travel", destinationId: "wal_travel", ruleName: "December trip", createdAt: "2026-10-25T06:02:00Z" },
  { id: "txn_0905", reference: "PS-20261025-FEE-0001", kind: "fee", direction: "debit", status: "successful", amount: naira(50), description: "Transfer fee", counterparty: "PaySplit", category: "Fees", destinationId: null, ruleName: null, createdAt: "2026-10-25T06:02:00Z" },
];

export const cashFlow: CashFlowPoint[] = [
  { month: "Jul", wallets: naira(195_000), beneficiaries: naira(110_000) },
  { month: "Aug", wallets: naira(227_500), beneficiaries: naira(110_000) },
  { month: "Sep", wallets: naira(245_000), beneficiaries: naira(100_000) },
  { month: "Oct", wallets: naira(227_500), beneficiaries: naira(110_000) },
  { month: "Nov", wallets: naira(195_000), beneficiaries: naira(110_000) },
  { month: "Dec", wallets: 0, beneficiaries: 0 },
];

export const notifications: AppNotification[] = [
  { id: "ntf_1", kind: "salary", title: "Salary received", body: "₦650,000.00 from Apex Digital Solutions Ltd landed in your PaySplit account.", read: false, createdAt: "2026-11-25T05:58:00Z", href: "/transactions/txn_1001" },
  { id: "ntf_2", kind: "split", title: "Split completed", body: "4 of 4 rules ran. ₦305,000.00 moved to wallets and beneficiaries.", read: false, createdAt: "2026-11-25T06:20:00Z", href: "/transactions" },
  { id: "ntf_3", kind: "split", title: "Transfer to Cooperative failed", body: "UBA was unavailable. We retried and it went through 15 minutes later.", read: true, createdAt: "2026-11-25T06:03:00Z", href: "/transactions/txn_1005" },
  { id: "ntf_4", kind: "security", title: "New sign-in", body: "Chrome on Windows, Lagos. If this wasn't you, change your password.", read: true, createdAt: "2026-11-20T19:40:00Z", href: "/settings/security" },
  { id: "ntf_5", kind: "kyc", title: "Identity verified", body: "Your BVN and selfie check passed. Your account is now Tier 2.", read: true, createdAt: "2026-06-02T08:55:00Z" },
];

export const notificationPrefs: NotificationPrefs = {
  push: { salaryReceived: true, splitCompleted: true, splitFailed: true, security: true },
  sms: { salaryReceived: true, splitCompleted: false, splitFailed: true, security: true },
  email: { salaryReceived: false, splitCompleted: true, splitFailed: true, security: true },
};

export const devices: Device[] = [
  { id: "dev_1", name: "Chrome on macOS", location: "Lagos, NG", lastActive: "2026-12-09T20:30:00Z", current: true },
  { id: "dev_2", name: "PaySplit iOS app · iPhone 15", location: "Lagos, NG", lastActive: "2026-12-08T07:12:00Z", current: false },
  { id: "dev_3", name: "Chrome on Windows", location: "Ibadan, NG", lastActive: "2026-11-20T19:40:00Z", current: false },
];

export const banks: Bank[] = [
  { code: "044", name: "Access Bank" },
  { code: "023", name: "Citibank" },
  { code: "050", name: "Ecobank" },
  { code: "070", name: "Fidelity Bank" },
  { code: "011", name: "First Bank" },
  { code: "214", name: "FCMB" },
  { code: "058", name: "GTBank" },
  { code: "030", name: "Heritage Bank" },
  { code: "50211", name: "Kuda" },
  { code: "100004", name: "Opay" },
  { code: "999991", name: "PalmPay" },
  { code: "076", name: "Polaris Bank" },
  { code: "101", name: "Providus Bank" },
  { code: "221", name: "Stanbic IBTC" },
  { code: "232", name: "Sterling Bank" },
  { code: "033", name: "UBA" },
  { code: "032", name: "Union Bank" },
  { code: "035", name: "Wema Bank" },
  { code: "057", name: "Zenith Bank" },
];
