import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { Badge, Card, LinkButton } from "@/components/ui";
import { BarChart, Donut } from "@/components/charts";
import { EmptyState } from "@/components/feedback";
import { formatBps, formatNaira } from "@/lib/money";
import { formatDate, greeting } from "@/lib/utils";
import {
  getCurrentUser,
  getDashboardSummary,
  getVirtualAccount,
  listNotifications,
  listTransactions,
  listWallets,
  type DemoScenario,
} from "@/server/data";
import { BalanceCard } from "./balance-card";
import { DashboardHero } from "./dashboard-hero";
import { KpiCard } from "./kpi-card";
import { OnboardingBanner } from "./onboarding-banner";
import { RecentActivity } from "./recent-activity";

const COLORS = { wallets: "#33A7F5", beneficiaries: "#000000", spend: "#D7D7D7" };

export async function DashboardView({ scenario, now }: { scenario: DemoScenario; now: Date }) {
  const [user, account, summary, transactions, wallets, notifications] = await Promise.all([
    getCurrentUser(scenario),
    getVirtualAccount(scenario),
    getDashboardSummary(scenario),
    listTransactions(scenario),
    listWallets(scenario),
    listNotifications(scenario),
  ]);
  const p = user.setupProgress;
  const onboarding = !(p.kyc && p.income && p.wallet && p.beneficiary && p.rule);
  const partitionTotal = summary.partition.spend + summary.partition.wallets + summary.partition.beneficiaries;

  return (
    <div className="space-y-6">
      <DashboardHero
        greeting={greeting(now)}
        firstName={user.firstName}
        dateLabel={formatDate(now.toISOString(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        notifications={notifications}
        hasWallets={wallets.length > 0}
      />

      {onboarding ? <OnboardingBanner progress={p} /> : null}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_repeat(3,1fr)]">
        <BalanceCard account={account} holder={`${user.firstName} ${user.lastName}`} verified={user.kycStatus === "approved"} />
        <KpiCard
          title="Split Allocation"
          href="/split-rules"
          value={formatNaira(summary.allocatedThisCycle).replace(/\.00$/, "")}
          footer={summary.allocatedThisCycle ? <><span>Allocation rate</span><span className="font-medium text-[#1f8a3b]">↑ {formatBps(summary.allocationBps)} of salary</span></> : <span>No set rule</span>}
        />
        <KpiCard
          title="Total in Wallets"
          href="/destination"
          value={formatNaira(summary.totalInWallets).replace(/\.00$/, "")}
          footer={wallets.length ? <><span>Active wallets</span><span className="font-medium text-ink">{wallets.length} target pockets</span></> : <><span>Active wallets</span><span>No wallet created</span></>}
        />
        <KpiCard
          title="Expected Next Split Run"
          href="/split-rules"
          value={summary.nextSplitDate ? formatDate(summary.nextSplitDate) : "—"}
          footer={
            <>
              <span>Fund status</span>
              {summary.nextSplitDate ? (summary.unallocated > 0 ? <Badge tone="success">Ready</Badge> : <Badge tone="warning">Awaiting salary</Badge>) : <Badge tone="danger">Unavailable</Badge>}
            </>
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-sans text-base font-semibold">Salary Allocation &amp; Split Cash Flow</h2>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {formatNaira(summary.cashFlow.reduce((s, d) => s + d.wallets + d.beneficiaries, 0)).replace(/\.00$/, "")}
                <span className="ml-2 align-middle text-xs font-normal text-gray-600">split in the last 6 months</span>
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-700">
              <Legend color={COLORS.wallets} label="Wallets" />
              <Legend color={COLORS.beneficiaries} label="Beneficiaries" />
            </div>
          </div>
          <div className="mt-4">
            {summary.cashFlow.length ? (
              <BarChart
                data={summary.cashFlow}
                series={[
                  { key: "wallets", label: "Wallets", color: COLORS.wallets },
                  { key: "beneficiaries", label: "Beneficiaries", color: COLORS.beneficiaries },
                ]}
              />
            ) : (
              <EmptyState title="No splits yet" description="Your monthly split history appears here after your first salary." className="h-[220px] py-0" />
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-base font-semibold">Salary Partition</h2>
            <Link href="/split-rules" className="inline-flex items-center gap-0.5 text-sm text-brand-500 hover:underline">
              See rules <ChevronRight className="size-4" />
            </Link>
          </div>
          <div className="mt-4 rounded-xl border border-gray-100 py-5">
            <Donut
              label="Salary partition"
              segments={[
                { label: "Wallets", value: summary.partition.wallets, color: COLORS.wallets },
                { label: "Beneficiaries", value: summary.partition.beneficiaries, color: COLORS.beneficiaries },
                { label: "Spend", value: summary.partition.spend, color: COLORS.spend },
              ]}
            >
              <span className="text-[11px] text-gray-600">Salary Remaining</span>
              <span className="text-lg font-semibold tabular-nums">{formatNaira(summary.partition.spend).replace(/\.00$/, "")}</span>
              <span className="text-[11px] text-[#1f8a3b]">{partitionTotal ? `${Math.round((summary.partition.spend / partitionTotal) * 100)}% left to spend` : "No salary set"}</span>
            </Donut>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <PartitionStat href="/destination" color={COLORS.wallets} label="Wallets" value={summary.partition.wallets} />
            <PartitionStat href="/destination?tab=beneficiaries" color={COLORS.beneficiaries} label="Beneficiaries" value={summary.partition.beneficiaries} />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <RecentActivity transactions={transactions} />
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-base font-semibold">Wallets</h2>
            <Link href="/destination" aria-label="All wallets" className="text-gray-600 hover:text-ink">
              <ChevronRight className="size-5" />
            </Link>
          </div>
          {wallets.length ? (
            <ul className="mt-4 space-y-2.5">
              {wallets.map((w, i) => (
                <li key={w.id}>
                  <Link
                    href={`/destination/wallets/${w.id}`}
                    className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 transition-opacity hover:opacity-90 ${i === 0 ? "bg-ink text-white" : i === 1 ? "bg-brand-500 text-white" : "bg-gray-50 text-ink"}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="size-2.5 rounded-full" style={{ background: w.color }} />
                      <span>
                        <span className="block text-sm font-medium">{w.name}</span>
                        <span className={`block text-xs ${i < 2 ? "text-white/70" : "text-gray-600"}`}>{w.target ? `Target ${formatNaira(w.target, { compact: true })}` : "No target"}</span>
                      </span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">{formatNaira(w.balance).replace(/\.00$/, "")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No wallet yet"
              description="You have no wallet to display yet. Create a wallet."
              action={<LinkButton href="/destination?new=wallet" size="sm" icon={<Plus className="size-4" />}>Create Wallet</LinkButton>}
            />
          )}
        </Card>
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function PartitionStat({ href, color, label, value }: { href: string; color: string; label: string; value: number }) {
  return (
    <Link href={href} className="flex items-center justify-between rounded-lg border-l-2 bg-gray-50 px-3 py-2 hover:bg-gray-100" style={{ borderColor: color }}>
      <span>
        <span className="block text-sm font-semibold tabular-nums">{formatNaira(value, { compact: true })}</span>
        <span className="block text-xs text-gray-600">{label}</span>
      </span>
      <ChevronRight className="size-4 text-gray-500" />
    </Link>
  );
}
