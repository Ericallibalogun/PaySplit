"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Share } from "lucide-react";
import { Chip, MobileList, MobileRow, Modal, Table, Td, Th, buttonClass } from "@/components/ui";
import { formatNaira } from "@/lib/money";
import type { Transaction } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { TxIcon, TxStatusBadge, amountClass, kindLabel } from "./tx-bits";

/** Figma "Transaction & Splits History" table. Clicking a row opens the Transaction Details sheet. */
export function TxTable({ transactions, destinationLabel = "Destination" }: { transactions: Transaction[]; destinationLabel?: string }) {
  const [open, setOpen] = useState<Transaction | null>(null);
  return (
    <>
      <MobileList label="Transactions">
        {transactions.map((t) => (
          <MobileRow
            key={t.id}
            onClick={() => setOpen(t)}
            leading={<TxIcon tx={t} className="size-8 [&_svg]:size-4" />}
            title={t.description}
            subtitle={formatDateTime(t.createdAt)}
            value={<span className={`font-medium tabular-nums ${amountClass(t)}`}>{formatNaira(t.direction === "credit" ? t.amount : -t.amount, { sign: true })}</span>}
            meta={
              <>
                <TxStatusBadge status={t.status} />
                <Chip>{t.category}</Chip>
              </>
            }
          />
        ))}
      </MobileList>
      <Table withMobileList>
        <thead>
          <tr>
            <Th className="w-10">
              <span className="sr-only">Select</span>
            </Th>
            <Th>Reference</Th>
            <Th>{destinationLabel}</Th>
            <Th>Category</Th>
            <Th>Date</Th>
            <Th>Status</Th>
            <Th>Amount</Th>
            <Th className="w-10">
              <span className="sr-only">Open</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id} className="group cursor-pointer hover:bg-gray-50" onClick={() => setOpen(t)}>
              <Td>
                <input type="checkbox" aria-label={`Select ${t.reference}`} className="size-4 rounded border-gray-300 accent-brand-500" onClick={(e) => e.stopPropagation()} />
              </Td>
              <Td>
                <span className="text-xs text-gray-700">{t.reference}</span>
              </Td>
              <Td>
                <span className="flex items-center gap-2">
                  <TxIcon tx={t} className="size-6 [&_svg]:size-3" />
                  {t.description}
                </span>
              </Td>
              <Td>
                <Chip>{t.category}</Chip>
              </Td>
              <Td>{formatDateTime(t.createdAt)}</Td>
              <Td>
                <TxStatusBadge status={t.status} />
              </Td>
              <Td>
                <span className={`font-medium tabular-nums ${amountClass(t)}`}>{formatNaira(t.direction === "credit" ? t.amount : -t.amount, { sign: true })}</span>
              </Td>
              <Td>
                <button type="button" aria-label={`Details for ${t.reference}`} className="rounded-full p-1 text-gray-500 hover:bg-gray-100" onClick={() => setOpen(t)}>
                  <ChevronRight className="size-4" />
                </button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <TxDetailsSheet tx={open} onClose={() => setOpen(null)} />
    </>
  );
}

export function TxDetailsSheet({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  return (
    <Modal open={!!tx} onClose={onClose} side="right" title="Transaction Details">
      {tx ? (
        <div className="-mx-6 flex min-h-[calc(100dvh-6rem)] flex-col">
          <div className="flex-1 bg-gray-50 px-6 py-6">
            <div className="overflow-hidden rounded-xl bg-surface">
              <div className="px-6 py-6 text-center">
                <p className="text-sm text-gray-700">{tx.direction === "credit" ? "Total Received Amount" : "Total Disbursed Amount"}</p>
                <p className="mt-1 font-display text-[2.25rem] leading-tight font-bold tabular-nums">{formatNaira(tx.amount)}</p>
                <div className="mt-2">
                  <TxStatusBadge status={tx.status} />
                </div>
              </div>
              <dl className="space-y-4 border-t border-gray-100 px-6 py-6 text-sm">
                <Row k={tx.direction === "credit" ? "Sender" : "Recipient / Destination"} v={tx.counterparty} />
                <Row k="Destination Type" v={tx.kind === "wallet_allocation" || tx.kind === "wallet_move" ? "Wallet" : tx.kind === "transfer" ? "Beneficiary" : kindLabel[tx.kind]} />
                {tx.ruleName ? <Row k="Split Rule" v={tx.ruleName} /> : null}
                <Row k="Timestamp" v={formatDateTime(tx.createdAt)} />
                <Row k="Settlement Reference" v={`Ref: ${tx.reference}`} />
              </dl>
              {tx.failureReason ? <p className="mx-6 mb-6 rounded-lg bg-danger-soft px-4 py-3 text-sm text-[#c4161a]">{tx.failureReason}</p> : null}
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-gray-100 px-6 pt-4">
            <Link href={`/transactions/${tx.id}`} className={buttonClass("ghost", "sm")}>
              Full details
            </Link>
            {tx.status === "successful" ? (
              <Link href={`/receipts/${tx.id}`} className={buttonClass("outline", "sm")}>
                <Share className="size-4" /> Export
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-gray-600">{k}</dt>
      <dd className="text-right font-medium text-ink">{v}</dd>
    </div>
  );
}
