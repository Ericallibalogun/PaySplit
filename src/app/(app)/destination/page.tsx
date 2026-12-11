import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout";
import { CardGridSkeleton } from "@/components/feedback";
import { DestinationView } from "@/features/wallets/components/destination-view";
import { listBanks, listBeneficiaries, listRules, listTransactions, listWallets, parseScenario } from "@/server/data";

export const metadata: Metadata = { title: "Destinations" };

export default function Page({ searchParams }: PageProps<"/destination">) {
  return (
    <>
      <PageHeader title="Destinations" crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Destinations" }]} />
      <Suspense fallback={<CardGridSkeleton count={3} className="xl:grid-cols-3" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/destination">["searchParams"] }) {
  const sp = await searchParams;
  const scenario = parseScenario(sp.demo);
  const [wallets, beneficiaries, rules, banks, transactions] = await Promise.all([listWallets(scenario), listBeneficiaries(scenario), listRules(scenario), listBanks(), listTransactions(scenario)]);
  const tab = sp.tab === "beneficiaries" ? "beneficiaries" : "wallets";
  const openNew = sp.new === "wallet" ? "wallets" : sp.new === "beneficiary" ? "beneficiaries" : null;
  return <DestinationView wallets={wallets} beneficiaries={beneficiaries} rules={rules} banks={banks} transactions={transactions} initialTab={openNew ?? tab} openNew={openNew} />;
}
