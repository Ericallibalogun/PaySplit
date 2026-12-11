import { Suspense } from "react";
import { TopNav } from "@/components/layout";
import { ToastProvider } from "@/components/feedback";
import { Logo, Skeleton } from "@/components/ui";
import { getCurrentUser, listNotifications } from "@/server/data";

// Signed-in shell: top nav (Dashboard, Transactions, Destination, Split Rules) per Figma web app.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <Suspense fallback={<NavFallback />}>
        <Nav />
      </Suspense>
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
    </ToastProvider>
  );
}

async function Nav() {
  const [user, notifications] = await Promise.all([getCurrentUser(), listNotifications()]);
  return (
    <TopNav
      firstName={user.firstName}
      fullName={`${user.firstName} ${user.lastName}`}
      unread={notifications.filter((n) => !n.read).length}
    />
  );
}

function NavFallback() {
  return (
    <header className="sticky top-0 z-40 border-b border-gray-100 bg-surface">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 lg:px-8">
        <Logo href="/dashboard" />
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
    </header>
  );
}
