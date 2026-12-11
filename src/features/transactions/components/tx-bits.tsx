import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Landmark, PiggyBank, Receipt, Wallet as WalletIcon } from "lucide-react";
import { Badge } from "@/components/ui";
import type { Transaction, TxKind, TxStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const kindLabel: Record<TxKind, string> = {
  salary: "Salary",
  wallet_allocation: "Wallet split",
  wallet_move: "Moved from wallet",
  transfer: "Beneficiary transfer",
  withdrawal: "Withdrawal",
  fee: "Fee",
};

export function TxStatusBadge({ status }: { status: TxStatus }) {
  const tone = status === "successful" ? "success" : status === "pending" ? "warning" : "danger";
  const label = status === "successful" ? "Success" : status === "pending" ? "Pending" : "Failed";
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  );
}

export function TxIcon({ tx, className }: { tx: Pick<Transaction, "kind" | "direction">; className?: string }) {
  const Icon =
    tx.kind === "salary" ? ArrowDownLeft : tx.kind === "wallet_allocation" ? PiggyBank : tx.kind === "wallet_move" ? ArrowLeftRight : tx.kind === "transfer" ? Landmark : tx.kind === "withdrawal" ? ArrowUpRight : tx.kind === "fee" ? Receipt : WalletIcon;
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full",
        tx.direction === "credit" ? "bg-success-soft text-[#1f8a3b]" : tx.kind === "wallet_allocation" ? "bg-brand-50 text-brand-600" : "bg-gray-100 text-gray-800",
        className,
      )}
      aria-hidden
    >
      <Icon className="size-4" />
    </span>
  );
}

/** Figma amount colours: wallet moves blue, payouts red, money in green. */
export function amountClass(tx: Pick<Transaction, "kind" | "direction">) {
  if (tx.direction === "credit") return "text-[#1f8a3b]";
  return tx.kind === "wallet_allocation" ? "text-brand-600" : "text-[#e0282c]";
}
