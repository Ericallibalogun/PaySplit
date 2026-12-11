import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Settings2 } from "lucide-react";
import { Badge, Card, LinkButton, ProgressBar } from "@/components/ui";
import { PageSkeleton } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { WalletDetailActions } from "@/features/wallets/components/wallet-detail-actions";
import { ActivityTable } from "@/features/transactions/components/activity-table";
import { formatBps, formatNaira } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { getCurrentUser, getRule, getWallet, listTransactions, ruleAmount } from "@/server/data";

export const metadata: Metadata = { title: "Wallet" };

export default function Page({ params }: PageProps<"/destination/wallets/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

/** Figma wallet detail: "← Wallet name", Edit Wallet / Move, 4 KPI tiles, Linked Rule row, Wallet Transaction History. */
async function Content({ params }: { params: PageProps<"/destination/wallets/[id]">["params"] }) {
  const { id } = await params;
  const wallet = await getWallet(id);
  if (!wallet) notFound();
  const [rule, user, txs] = await Promise.all([wallet.ruleId ? getRule(wallet.ruleId) : null, getCurrentUser(), listTransactions()]);
  const activity = txs.filter((t) => t.destinationId === wallet.id);
  const ok = activity.filter((t) => t.status === "successful");
  const allocated = ok.filter((t) => t.kind === "wallet_allocation").reduce((s, t) => s + t.amount, 0);
  const movedBack = ok.filter((t) => t.kind === "wallet_move").reduce((s, t) => s + t.amount, 0);
  const pct = wallet.target ? (wallet.balance / wallet.target) * 100 : null;
  const perRun = rule ? ruleAmount(rule, user.monthlySalary ?? 0) : 0;

  return (
    <>
      <PageHeader title={wallet.name} backHref="/destination" actions={<WalletDetailActions wallet={wallet} />} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Available Balance" value={formatNaira(wallet.balance)} accent={wallet.color} />
        <Kpi label="Total Allocated" value={formatNaira(allocated)} />
        <Kpi label="Total Moved back" value={formatNaira(movedBack)} />
        <Card className="p-5">
          <p className="text-sm text-gray-700">Goal Progress</p>
          {pct !== null ? (
            <>
              <p className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-sm text-gray-700">
                  Target: <span className="font-semibold text-ink">{formatNaira(wallet.target!)}</span>
                </span>
                <span className="text-sm font-semibold">{Math.min(100, Math.round(pct))}%</span>
              </p>
              <ProgressBar value={pct} tone={pct >= 100 ? "success" : "dark"} striped className="mt-2 h-2.5" />
              {perRun > 0 && wallet.target! > wallet.balance ? (
                <p className="mt-2 text-xs text-gray-600">About {Math.ceil((wallet.target! - wallet.balance) / perRun)} more paydays</p>
              ) : null}
            </>
          ) : (
            <p className="mt-2 text-sm text-gray-600">No target set for this wallet.</p>
          )}
        </Card>
      </div>

      <Card className="mt-4 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="flex items-center gap-2 font-medium">
            Linked Rule
            {rule ? <Badge tone={rule.status === "active" ? "success" : "neutral"} dot>{rule.status === "active" ? "Active" : "Paused"}</Badge> : null}
          </p>
          {rule ? (
            <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-1 text-sm">
              <div>
                <dt className="inline text-gray-600">Allocation Method &amp; Value: </dt>
                <dd className="inline font-medium">{rule.value.kind === "percentage" ? `${formatBps(rule.value.bps)} of salary` : formatNaira(rule.value.amount)}</dd>
              </div>
              <div>
                <dt className="inline text-gray-600">Last Modified: </dt>
                <dd className="inline font-medium">{formatDate(rule.lastRunAt ?? rule.createdAt)}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-1 text-sm text-gray-600">No rule funds this wallet yet. Link one to fill it every payday.</p>
          )}
        </div>
        <LinkButton href={rule ? `/split-rules/${rule.id}` : `/split-rules?wallet=${wallet.id}`} variant="outline" size="sm" icon={<Settings2 className="size-4" />}>
          {rule ? "Reconfigure Rule" : "Create Rule"}
        </LinkButton>
      </Card>

      <ActivityTable
        className="mt-6"
        title="Wallet Transaction History"
        transactions={activity}
        filterLabels={["Allocated", "Moved"]}
        emptyTitle="No activity yet"
        emptyDescription="Splits into this wallet will show here."
      />
    </>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <Card className="p-5" style={accent ? { background: `linear-gradient(180deg, ${accent}1f 0%, #ffffff 80%)` } : undefined}>
      <p className="text-sm text-gray-700">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
    </Card>
  );
}
