import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";
import { DashboardSkeleton } from "@/features/dashboard/components/dashboard-skeleton";
import { parseScenario } from "@/server/data";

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
  const { demo } = await searchParams;
  await io(); // greeting and date are per-request
  return <DashboardView scenario={parseScenario(demo)} now={new Date()} />;
}
