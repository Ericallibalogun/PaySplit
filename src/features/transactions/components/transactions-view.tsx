"use client";

import { useMemo, useState } from "react";
import { Pagination, SearchBox, Segmented, TableCard, usePaged } from "@/components/ui";
import { EmptyState } from "@/components/feedback";
import type { Transaction } from "@/lib/types";
import { TxTable } from "./tx-table";

type Filter = "all" | "wallet" | "beneficiary";

/** Figma Transactions: "Transaction & Splits History" table with All / Wallet / Beneficiary filter. */
export function TransactionsView({ transactions }: { transactions: Transaction[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return transactions.filter(
      (t) =>
        (filter === "all" || (filter === "wallet" && t.kind === "wallet_allocation") || (filter === "beneficiary" && t.kind === "transfer")) &&
        (!term || `${t.description} ${t.counterparty} ${t.reference} ${t.category} ${t.ruleName ?? ""}`.toLowerCase().includes(term)),
    );
  }, [transactions, filter, q]);
  const { page, pages, setPage, slice } = usePaged(rows, 10);

  if (transactions.length === 0) {
    return (
      <TableCard title="Transaction & Splits History">
        <EmptyState title="No transactions yet" description="When your salary lands and your rules run, every movement shows up here." />
      </TableCard>
    );
  }

  return (
    <TableCard
      title="Transaction & Splits History"
      toolbar={
        <>
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} label="Search transactions" />
          <Segmented
            size="sm"
            label="Filter by destination"
            value={filter}
            onChange={(v) => { setFilter(v); setPage(1); }}
            options={[
              { value: "all", label: "All" },
              { value: "wallet", label: "Wallet" },
              { value: "beneficiary", label: "Beneficiary" },
            ]}
          />
        </>
      }
      footer={
        <>
          <span>
            Showing {slice.length} of {rows.length} activity entries
          </span>
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      }
    >
      {slice.length ? <TxTable transactions={slice} /> : <EmptyState title="No matching transactions" description="Try a different filter or search term." />}
    </TableCard>
  );
}
