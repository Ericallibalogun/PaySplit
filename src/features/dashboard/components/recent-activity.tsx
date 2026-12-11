"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Card, LinkButton, Segmented } from "@/components/ui";
import { EmptyState } from "@/components/feedback";
import { formatNaira } from "@/lib/money";
import type { Transaction } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { kindLabel, TxIcon, TxStatusBadge } from "@/features/transactions/components/tx-bits";

type Filter = "all" | "wallets" | "beneficiaries";

export function RecentActivity({ transactions }: { transactions: Transaction[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return transactions
      .filter((t) => (filter === "all" ? true : filter === "wallets" ? t.kind === "wallet_allocation" : t.kind === "transfer"))
      .filter((t) => !term || `${t.description} ${t.counterparty} ${t.ruleName ?? ""}`.toLowerCase().includes(term))
      .slice(0, 6);
  }, [transactions, filter, q]);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h2 className="font-sans text-base font-semibold">Recent Activity &amp; Splits</h2>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Search activity</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-9 w-40 rounded-lg border border-gray-150 pr-3 pl-9 text-sm outline-none focus:border-brand-500" />
          </label>
          <Segmented
            label="Filter activity"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All Transactions" },
              { value: "wallets", label: "Wallets" },
              { value: "beneficiaries", label: "Beneficiaries" },
            ]}
          />
        </div>
      </div>
      {transactions.length === 0 ? (
        <EmptyState title="No activity yet" description="Activities will be displayed here once your first salary is split." />
      ) : rows.length === 0 ? (
        <EmptyState title="No matches" description="Try a different search or filter." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-gray-50 text-left text-xs text-gray-600">
              <tr>
                <th className="px-5 py-2.5 font-medium">Destination / Rule</th>
                <th className="px-3 py-2.5 font-medium">Category</th>
                <th className="px-3 py-2.5 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <Link href={`/transactions/${t.id}`} className="flex items-center gap-3">
                      <TxIcon tx={t} className="size-8" />
                      <span>
                        <span className="block font-medium text-ink">{t.counterparty.split(" · ")[0]}</span>
                        <span className="block text-xs text-gray-600">{t.ruleName ?? t.description}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-gray-700">{kindLabel[t.kind]}</td>
                  <td className="px-3 py-3 text-gray-700">{formatDate(t.createdAt)}</td>
                  <td className="px-3 py-3"><TxStatusBadge status={t.status} /></td>
                  <td className={`px-5 py-3 text-right font-medium tabular-nums ${t.direction === "credit" ? "text-[#1f8a3b]" : "text-ink"}`}>
                    {formatNaira(t.direction === "credit" ? t.amount : -t.amount, { sign: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {transactions.length > 0 ? (
        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-xs text-gray-600">
          Showing {rows.length} of {transactions.length} activities
          <LinkButton href="/transactions" variant="ghost" size="sm">View full ledger</LinkButton>
        </div>
      ) : null}
    </Card>
  );
}
