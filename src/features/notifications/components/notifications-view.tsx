"use client";

import Link from "next/link";
import { useState } from "react";
import { BadgeCheck, Banknote, Bell, ShieldAlert, Split } from "lucide-react";
import { Button, Card, Segmented } from "@/components/ui";
import { EmptyState } from "@/components/feedback";
import type { AppNotification } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

type Filter = "all" | "unread" | "read";
const icons = { salary: Banknote, split: Split, kyc: BadgeCheck, security: ShieldAlert, system: Bell };

export function NotificationsView({ notifications }: { notifications: AppNotification[] }) {
  const [items, setItems] = useState(notifications);
  const [filter, setFilter] = useState<Filter>("all");
  const unread = items.filter((n) => !n.read).length;
  const shown = items.filter((n) => filter === "all" || (filter === "unread" ? !n.read : n.read));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
        <Segmented
          label="Filter notifications"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: items.length },
            { value: "unread", label: "Unread", count: unread },
            { value: "read", label: "Read", count: items.length - unread },
          ]}
        />
        <Button variant="ghost" size="sm" disabled={!unread} onClick={() => setItems((all) => all.map((n) => ({ ...n, read: true })))}>
          Mark all as read
        </Button>
      </div>
      {shown.length ? (
        <ul className="divide-y divide-gray-100">
          {shown.map((n) => {
            const Icon = icons[n.kind];
            const body = (
              <div className={cn("flex gap-4 px-5 py-4", !n.read && "bg-brand-50/50")}>
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", n.kind === "security" ? "bg-warning-soft text-[#b35f12]" : "bg-brand-100 text-brand-700")}>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    {n.title}
                    {!n.read ? <span className="size-2 rounded-full bg-brand-500" aria-label="Unread" /> : null}
                  </p>
                  <p className="mt-0.5 text-sm text-gray-700">{n.body}</p>
                  <p className="mt-1 text-xs text-gray-500">{formatDateTime(n.createdAt)}</p>
                </div>
              </div>
            );
            return (
              <li key={n.id} onClick={() => setItems((all) => all.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}>
                {n.href ? <Link href={n.href} className="block hover:bg-gray-50">{body}</Link> : body}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={<Bell className="size-5" />} title={filter === "unread" ? "You're all caught up" : "No notifications yet"} description="Salary, split and security alerts will show up here." />
      )}
    </Card>
  );
}
