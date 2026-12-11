import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";
import { SetupWizard } from "@/features/settings/components/setup-wizard";
import { getCurrentUser, listBanks } from "@/server/data";

export const metadata: Metadata = { title: "Setup checklist" };

// Figma: the setup checklist is a modal over the (empty) dashboard.
export default function Page() {
  return (
    <>
      <div aria-hidden className="pointer-events-none select-none">
        <Suspense fallback={null}>
          <DashboardBackdrop />
        </Suspense>
      </div>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-black/45 backdrop-blur-[2px]">
        <div className="flex min-h-full items-center justify-center px-4 py-10">
          <Suspense fallback={<div className="h-[520px] w-full max-w-[560px] animate-shimmer rounded-[20px] bg-surface" />}>
            <Wizard />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function DashboardBackdrop() {
  await io();
  return <DashboardView scenario="empty" now={new Date()} />;
}

async function Wizard() {
  const [user, banks] = await Promise.all([getCurrentUser("new"), listBanks()]);
  return <SetupWizard banks={banks} initial={{ employer: user.employer, salary: user.monthlySalary, payday: user.payday }} />;
}
