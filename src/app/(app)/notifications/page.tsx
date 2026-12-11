import type { Metadata } from "next";
import { Suspense } from "react";
import { Settings } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { Card, LinkButton } from "@/components/ui";
import { ListSkeleton } from "@/components/feedback";
import { NotificationsView } from "@/features/notifications/components/notifications-view";
import { listNotifications, parseScenario } from "@/server/data";

export const metadata: Metadata = { title: "Notifications" };

export default function Page({ searchParams }: PageProps<"/notifications">) {
  return (
    <>
      <PageHeader title="Notifications" actions={<LinkButton href="/settings#notifications" variant="outline" size="sm" icon={<Settings className="size-4" />}>Preferences</LinkButton>} />
      <Suspense fallback={<Card><ListSkeleton /></Card>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/notifications">["searchParams"] }) {
  return <NotificationsView notifications={await listNotifications(parseScenario((await searchParams).demo))} />;
}
