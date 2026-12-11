import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge, Card } from "@/components/ui";
import { PageHeader } from "@/components/layout";
import { PageSkeleton } from "@/components/feedback";
import { RuleEditor } from "@/features/split-rules/components/rule-editor";
import { formatBps, formatNaira, toBps } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { getCurrentUser, getRule, listBeneficiaries, listRules, listWallets, ruleAmount } from "@/server/data";

export const metadata: Metadata = { title: "Split rule" };

export default function Page({ params }: PageProps<"/split-rules/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/split-rules/[id]">["params"] }) {
  const { id } = await params;
  const rule = await getRule(id);
  if (!rule) notFound();
  const [wallets, beneficiaries, rules, user] = await Promise.all([listWallets(), listBeneficiaries(), listRules(), getCurrentUser()]);
  const salary = user.monthlySalary ?? 0;
  const others = rules.filter((r) => r.status === "active" && r.id !== rule.id).reduce((s, r) => s + ruleAmount(r, salary), 0);

  return (
    <>
      <PageHeader title={rule.name} crumbs={[{ label: "Split Rules", href: "/split-rules" }, { label: rule.name }]} />
      <div className="mx-auto mb-4 grid max-w-2xl gap-3 sm:grid-cols-4">
        {[
          ["Status", <Badge key="s" tone={rule.status === "active" ? "success" : "neutral"} dot>{rule.status === "active" ? "Active" : "Paused"}</Badge>],
          ["Per payday", formatNaira(ruleAmount(rule, salary))],
          ["Condition", rule.condition ?? "Any salary credit"],
          ["Last run", rule.lastRunAt ? formatDateTime(rule.lastRunAt) : "Not yet run"],
        ].map(([k, v]) => (
          <Card key={String(k)} className="p-3">
            <p className="text-xs text-gray-600">{k}</p>
            <div className="mt-1 truncate text-sm font-semibold">{v}</div>
          </Card>
        ))}
      </div>
      <p className="mx-auto mb-3 max-w-2xl text-xs text-gray-600">
        Other active rules allocate {formatBps(toBps(others, salary))} of your {formatNaira(salary)} salary.
      </p>
      <RuleEditor wallets={wallets} beneficiaries={beneficiaries} rule={rule} salary={salary} allocatedBpsExcludingThis={toBps(others, salary)} />
    </>
  );
}
