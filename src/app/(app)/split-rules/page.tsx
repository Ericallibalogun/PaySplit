import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout";
import { PageSkeleton } from "@/components/feedback";
import { RulesView } from "@/features/split-rules/components/rules-view";
import { NewRuleButton } from "@/features/split-rules/components/new-rule-button";
import { getCurrentUser, listBeneficiaries, listRules, listWallets, parseScenario, ruleAmount } from "@/server/data";

export const metadata: Metadata = { title: "Split Rules" };

export default function Page({ searchParams }: PageProps<"/split-rules">) {
  return (
    <>
      <PageHeader title="Split Rules" crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Split Rules" }]} actions={<NewRuleButton />} />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/split-rules">["searchParams"] }) {
  const sp = await searchParams;
  const scenario = parseScenario(sp.demo);
  const [rules, user, wallets, beneficiaries] = await Promise.all([listRules(scenario), getCurrentUser(scenario), listWallets(scenario), listBeneficiaries(scenario)]);
  const salary = user.monthlySalary ?? 0;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const wallet = one(sp.wallet);
  const beneficiary = one(sp.beneficiary);
  const openNew = wallet ? ({ type: "wallet", id: wallet } as const) : beneficiary ? ({ type: "beneficiary", id: beneficiary } as const) : one(sp.new) ? true : null;
  return (
    <RulesView
      key={JSON.stringify(openNew)}
      rules={rules.map((r) => ({ ...r, amount: ruleAmount(r, salary) }))}
      salary={salary}
      wallets={wallets}
      beneficiaries={beneficiaries}
      openNew={openNew}
    />
  );
}
