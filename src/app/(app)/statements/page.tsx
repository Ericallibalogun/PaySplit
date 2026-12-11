import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout";
import { PageSkeleton } from "@/components/feedback";
import { StatementForm } from "@/features/transactions/components/statement-form";
import { listTransactions } from "@/server/data";

export const metadata: Metadata = { title: "Export statement" };

export default function Page() {
  return (
    <>
      <PageHeader title="Export statement" crumbs={[{ label: "Transactions", href: "/transactions" }, { label: "Export" }]} description="Download your PaySplit activity for a period as a CSV file." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  return <StatementForm transactions={await listTransactions()} />;
}
