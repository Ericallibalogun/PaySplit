"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Alert, Button, Card, Input, Select } from "@/components/ui";
import type { Transaction } from "@/lib/types";

/** Statement export. Mock: builds the CSV in the browser. Backend: POST /api/statements. */
export function StatementForm({ transactions }: { transactions: Transaction[] }) {
  const [from, setFrom] = useState("2026-10-01");
  const [to, setTo] = useState("2026-12-31");
  const [kind, setKind] = useState("all");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const download = () => {
    if (from > to) return setMsg({ tone: "error", text: "The start date must be before the end date." });
    const rows = transactions.filter((t) => t.createdAt.slice(0, 10) >= from && t.createdAt.slice(0, 10) <= to && (kind === "all" || t.kind === kind));
    if (!rows.length) return setMsg({ tone: "error", text: "No transactions in that period." });
    const header = ["Date", "Reference", "Description", "Counterparty", "Rule", "Direction", "Status", "Amount (NGN)"];
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const csv = [header, ...rows.map((t) => [t.createdAt, t.reference, t.description, t.counterparty, t.ruleName ?? "", t.direction, t.status, (t.amount / 100).toFixed(2)])]
      .map((r) => r.map((c) => esc(String(c))).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `paysplit-statement-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg({ tone: "success", text: `Downloaded ${rows.length} transactions.` });
  };

  return (
    <Card className="max-w-xl p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <Select
        className="mt-4"
        label="Transactions"
        value={kind}
        onChange={(e) => setKind(e.target.value)}
        options={[
          { value: "all", label: "All transactions" },
          { value: "salary", label: "Salary credits" },
          { value: "wallet_allocation", label: "Wallet splits" },
          { value: "transfer", label: "Beneficiary transfers" },
        ]}
      />
      {msg ? <Alert tone={msg.tone} className="mt-4">{msg.text}</Alert> : null}
      <Button className="mt-6" block icon={<Download className="size-4" />} onClick={download}>
        Download CSV
      </Button>
    </Card>
  );
}
