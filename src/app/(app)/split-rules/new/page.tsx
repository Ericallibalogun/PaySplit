import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout";
import { PageSkeleton } from "@/components/feedback";
import { RuleEditor } from "@/features/split-rules/components/rule-editor";
import { getCurrentUser, listBeneficiaries, listRules, listWallets, ruleAmount } from "@/server/data";
import { toBps } from "@/lib/money";

export const metadata: Metadata = { title: "Create split rule" };

export default function Page() {
  return (
    <>
      <PageHeader title="Create Split Rule" crumbs={[{ label: "Split Rules", href: "/split-rules" }, { label: "New rule" }]} />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const [wallets, beneficiaries, rules, user] = await Promise.all([listWallets(), listBeneficiaries(), listRules(), getCurrentUser()]);
  const salary = user.monthlySalary ?? 0;
  const allocated = rules.filter((r) => r.status === "active").reduce((s, r) => s + ruleAmount(r, salary), 0);
  return <RuleEditor wallets={wallets} beneficiaries={beneficiaries} salary={salary} allocatedBpsExcludingThis={toBps(allocated, salary)} />;
}
