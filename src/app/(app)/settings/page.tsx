import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback";
import { NotificationPrefsForm } from "@/features/settings/components/notification-prefs-form";
import { ProfileAside } from "@/features/settings/components/profile-aside";
import { ProfileForm, Section } from "@/features/settings/components/profile-form";
import { SecurityPanel } from "@/features/settings/components/security-panel";
import { getCurrentUser, getNotificationPrefs, getVirtualAccount, listDevices, listWallets, parseScenario } from "@/server/data";

export const metadata: Metadata = { title: "Profile & Setting" };

export default function Page({ searchParams }: PageProps<"/settings">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/settings">["searchParams"] }) {
  const scenario = parseScenario((await searchParams).demo);
  const [user, account, wallets, prefs, devices] = await Promise.all([getCurrentUser(scenario), getVirtualAccount(scenario), listWallets(scenario), getNotificationPrefs(), listDevices()]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
      <ProfileAside user={user} account={account} wallets={wallets} memberSince="June 2026" />
      <div className="rounded-card border border-gray-100 bg-gray-50/70 p-4 shadow-card sm:p-5">
        <ProfileForm user={user} />
        <Section id="notifications" title="Notifications" className="mt-6">
          <NotificationPrefsForm prefs={prefs} />
        </Section>
        <Section id="security" title="Security" className="mt-6">
          <SecurityPanel devices={devices} passwordUpdatedAt="2026-08-24T10:00:00Z" />
        </Section>
      </div>
    </div>
  );
}
