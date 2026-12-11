import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Settings2 } from "lucide-react";
import { Badge, Card, CopyButton, LinkButton } from "@/components/ui";
import { PageSkeleton } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { BeneficiaryDetailActions } from "@/features/beneficiaries/components/beneficiary-detail-actions";
import { ActivityTable } from "@/features/transactions/components/activity-table";
import { categoryLabel } from "@/lib/options";
import { formatBps, formatNaira } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { getBeneficiary, getRule, listBanks, listTransactions } from "@/server/data";

export const metadata: Metadata = { title: "Beneficiary" };

export default function Page({ params }: PageProps<"/destination/beneficiaries/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

/** Figma beneficiary detail: Total Allocated, Linked Rule and account cards on the left, Transfer History on the right. */
async function Content({ params }: { params: PageProps<"/destination/beneficiaries/[id]">["params"] }) {
  const { id } = await params;
  const b = await getBeneficiary(id);
  if (!b) notFound();
  const [rule, banks, txs] = await Promise.all([b.ruleId ? getRule(b.ruleId) : null, listBanks(), listTransactions()]);
  const activity = txs.filter((t) => t.destinationId === b.id);
  const label = b.nickname ?? b.name;

  return (
    <>
      <PageHeader title={label} backHref="/destination?tab=beneficiaries" actions={<BeneficiaryDetailActions beneficiary={b} banks={banks} />} />
      <div className="grid items-start gap-4 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Card className="bg-gradient-to-b from-brand-50 to-surface p-5">
            <p className="text-sm text-gray-700">Total Allocated</p>
            <p className="mt-2 font-display text-[2rem] leading-tight font-bold tabular-nums">{formatNaira(b.totalSent)}</p>
            <p className="mt-1 text-xs text-gray-600">Cumulative salary split</p>
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-2 font-medium">
              Linked Rule
              {rule ? <Badge tone={rule.status === "active" ? "success" : "neutral"} dot>{rule.status === "active" ? "Active" : "Paused"}</Badge> : null}
            </p>
            {rule ? (
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-600">Allocation Method &amp; Value</dt>
                  <dd className="font-medium">{rule.value.kind === "fixed" ? formatNaira(rule.value.amount) : formatBps(rule.value.bps)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-600">Last Modified</dt>
                  <dd className="font-medium">{formatDate(rule.lastRunAt ?? rule.createdAt)}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-gray-600">No rule pays this beneficiary yet.</p>
            )}
            <LinkButton href={rule ? `/split-rules/${rule.id}` : `/split-rules?beneficiary=${b.id}`} variant="outline" size="sm" block className="mt-4" icon={<Settings2 className="size-4" />}>
              {rule ? "Reconfigure Rule" : "Create Rule"}
            </LinkButton>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-gray-600">Account Number</p>
            <p className="mt-1 flex items-center justify-between gap-2 font-display text-[1.75rem] leading-tight font-bold tabular-nums">
              {b.accountNumber}
              <CopyButton value={b.accountNumber} label="Copy account number" />
            </p>
            <dl className="mt-4 space-y-3 text-sm">
              <Field k="Account Name" v={b.name} />
              <Field k="Bank Name" v={b.bankName} />
              <Field k="Category" v={categoryLabel(b.category)} />
              {b.narration ? <Field k="Narration" v={b.narration} /> : null}
              <Field k="Next split" v={b.nextSplitDate && rule?.status === "active" ? formatDate(b.nextSplitDate) : "Not scheduled"} />
            </dl>
          </Card>
        </div>
        <ActivityTable className="min-w-0" title="Transfer History" transactions={activity} emptyTitle="No transfers yet" emptyDescription="Transfers to this beneficiary will show here." />
      </div>
    </>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-600">{k}</dt>
      <dd className="font-medium">{v}</dd>
    </div>
  );
}
