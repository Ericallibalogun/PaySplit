"use client";

import { useMemo, useState } from "react";
import { Pagination, SearchBox, Segmented, TableCard, usePaged } from "@/components/ui";
import { EmptyState } from "@/components/feedback";
import type { Transaction } from "@/lib/types";
import { TxTable } from "./tx-table";

type Filter = "all" | "in" | "out";

/**
 * Wallet / beneficiary activity tables (Figma: "All Wallet Activity", "Wallet Transaction History",
 * "Transfer History"). "in" = splits into a wallet, "out" = money moved back out of it.
 */
export function ActivityTable({
  title,
  transactions,
  filterLabels,
  emptyTitle,
  emptyDescription,
  className,
}: {
  title: string;
  transactions: Transaction[];
  /** [in, out] labels, e.g. ["Money in", "Money out"] or ["Allocated", "Moved"]. Omit for no filter. */
  filterLabels?: [string, string];
  emptyTitle: string;
  emptyDescription: string;
  className?: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return transactions.filter(
      (t) =>
        (filter === "all" || (filter === "in") === (t.kind === "wallet_allocation" || t.kind === "transfer")) &&
        (!term || `${t.description} ${t.reference} ${t.category}`.toLowerCase().includes(term)),
    );
  }, [transactions, filter, q]);
  const { page, pages, setPage, slice } = usePaged(rows, 10);

  return (
    <TableCard
      className={className}
      title={title}
      toolbar={
        transactions.length ? (
          <>
            <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} label={`Search ${title}`} />
            {filterLabels ? (
              <Segmented
                size="sm"
                label={`Filter ${title}`}
                value={filter}
                onChange={(v) => { setFilter(v); setPage(1); }}
                options={[
                  { value: "all", label: "All" },
                  { value: "in", label: filterLabels[0] },
                  { value: "out", label: filterLabels[1] },
                ]}
              />
            ) : null}
          </>
        ) : null
      }
      footer={
        transactions.length ? (
          <>
            <span>
              Showing {slice.length} of {rows.length} activity entries
            </span>
            <Pagination page={page} pages={pages} onChange={setPage} />
          </>
        ) : null
      }
    >
      {slice.length ? (
        <TxTable transactions={slice} />
      ) : transactions.length ? (
        <EmptyState title="No matching activity" description="Try a different filter or search term." />
      ) : (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      )}
    </TableCard>
  );
}
