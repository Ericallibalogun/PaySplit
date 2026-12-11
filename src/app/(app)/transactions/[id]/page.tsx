import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Check, Clock, FileText, X } from "lucide-react";
import { Alert, Card, LinkButton } from "@/components/ui";
import { PageHeader } from "@/components/layout";
import { PageSkeleton } from "@/components/feedback";
import { kindLabel, TxIcon, TxStatusBadge } from "@/features/transactions/components/tx-bits";
import { formatNaira } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { getTransaction } from "@/server/data";

export const metadata: Metadata = { title: "Transaction details" };

export default function Page({ params }: PageProps<"/transactions/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/transactions/[id]">["params"] }) {
  const { id } = await params;
  const t = await getTransaction(id);
  if (!t) notFound();
  const steps = [
    { label: t.kind === "salary" ? "Credit received" : "Split started", time: t.createdAt, state: "done" as const },
    { label: t.kind === "salary" ? "Rules queued" : "Sent to bank", time: t.createdAt, state: t.status === "failed" ? ("failed" as const) : ("done" as const) },
    { label: t.status === "pending" ? "Awaiting confirmation" : t.status === "failed" ? "Failed" : "Completed", time: t.createdAt, state: t.status === "successful" ? ("done" as const) : t.status === "failed" ? ("failed" as const) : ("pending" as const) },
  ];

  return (
    <>
      <PageHeader
        title="Transaction details"
        crumbs={[{ label: "Transactions", href: "/transactions" }, { label: t.reference }]}
        actions={t.status === "successful" ? <LinkButton href={`/receipts/${t.id}`} variant="outline" size="sm" icon={<FileText className="size-4" />}>View receipt</LinkButton> : null}
      />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <TxIcon tx={t} className="size-12" />
            <div>
              <p className="text-sm text-gray-600">{kindLabel[t.kind]}</p>
              <p className={`text-[2rem] leading-tight font-semibold tabular-nums ${t.direction === "credit" ? "text-[#1f8a3b]" : ""}`}>{formatNaira(t.direction === "credit" ? t.amount : -t.amount, { sign: true })}</p>
            </div>
            <div className="ml-auto"><TxStatusBadge status={t.status} /></div>
          </div>
          {t.failureReason ? <Alert tone="error" className="mt-5">{t.failureReason}</Alert> : null}
          <dl className="mt-6 divide-y divide-gray-100 rounded-xl border border-gray-100">
            {[
              ["Description", t.description],
              [t.direction === "credit" ? "From" : "To", t.counterparty],
              ["Split rule", t.ruleName ?? "—"],
              ["Date", formatDateTime(t.createdAt)],
              ["Reference", t.reference],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-4 py-3 text-sm">
                <dt className="text-gray-600">{k}</dt>
                <dd className="text-right font-medium break-all">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card className="p-6">
          <h2 className="font-sans text-base font-semibold">Timeline</h2>
          <ol className="mt-4 space-y-5">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${s.state === "done" ? "bg-success-soft text-[#1f8a3b]" : s.state === "failed" ? "bg-danger-soft text-danger" : "bg-warning-soft text-[#b35f12]"}`}>
                  {s.state === "done" ? <Check className="size-4" /> : s.state === "failed" ? <X className="size-4" /> : <Clock className="size-4" />}
                </span>
                <div>
                  <p className="text-sm font-medium">{s.label}</p>
                  <p className="text-xs text-gray-600">{formatDateTime(s.time)}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}
