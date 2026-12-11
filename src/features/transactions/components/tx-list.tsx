import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatNaira } from "@/lib/money";
import type { Transaction } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { TxIcon, TxStatusBadge } from "./tx-bits";

/** Compact transaction rows used in detail pages and the ledger. */
export function TxList({ transactions }: { transactions: Transaction[] }) {
  return (
    <ul className="divide-y divide-gray-100">
      {transactions.map((t) => (
        <li key={t.id}>
          <Link href={`/transactions/${t.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50">
            <TxIcon tx={t} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{t.description}</p>
              <p className="truncate text-xs text-gray-600">
                {formatDateTime(t.createdAt)} {t.ruleName ? `· ${t.ruleName}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className={`text-sm font-semibold tabular-nums ${t.direction === "credit" ? "text-[#1f8a3b]" : "text-ink"}`}>{formatNaira(t.direction === "credit" ? t.amount : -t.amount, { sign: true })}</p>
              <div className="mt-0.5">
                <TxStatusBadge status={t.status} />
              </div>
            </div>
            <ChevronRight className="size-4 shrink-0 text-gray-400" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
