import type { Metadata } from "next";
import { Suspense } from "react";
import { Share } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { Card, LinkButton } from "@/components/ui";
import { ListSkeleton } from "@/components/feedback";
import { TransactionsView } from "@/features/transactions/components/transactions-view";
import { listTransactions, parseScenario } from "@/server/data";

export const metadata: Metadata = { title: "Transactions" };

export default function Page({ searchParams }: PageProps<"/transactions">) {
  return (
    <>
      <PageHeader
        title="Transactions"
        crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Transactions" }]}
        actions={
          <LinkButton href="/statements" icon={<Share className="size-4" />}>
            Export Statement CSV
          </LinkButton>
        }
      />
      <Suspense
        fallback={
          <Card>
            <ListSkeleton rows={8} />
          </Card>
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/transactions">["searchParams"] }) {
  const transactions = await listTransactions(parseScenario((await searchParams).demo));
  return <TransactionsView transactions={transactions} />;
}
