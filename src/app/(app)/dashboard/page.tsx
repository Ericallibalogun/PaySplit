import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";
import { DashboardSkeleton } from "@/features/dashboard/components/dashboard-skeleton";
import { parseScenario } from "@/server/data";
import { confirmTestSalaryPayment } from "@/features/payments/actions";

export const metadata: Metadata = { title: "Dashboard" };

// Append ?demo=empty | new | error to preview the empty, new-user and error states.
export default function Page({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const { demo, reference } = await searchParams;
  // Back from Paystack test checkout: confirm the charge so the split shows without waiting on the webhook.
  if (typeof reference === "string") await confirmTestSalaryPayment(reference);
  await io(); // greeting and date are per-request
  return <DashboardView scenario={parseScenario(demo)} now={new Date()} />;
}
