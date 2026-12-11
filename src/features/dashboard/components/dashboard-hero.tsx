"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, ChevronRight, Download, Plus } from "lucide-react";
import type { AppNotification } from "@/lib/types";
import { LinkButton } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Dark hero with greeting, notification carousel and primary actions (Figma dashboard header). */
export function DashboardHero({
  greeting,
  firstName,
  dateLabel,
  notifications,
  hasWallets,
}: {
  greeting: string;
  firstName: string;
  dateLabel: string;
  notifications: AppNotification[];
  hasWallets: boolean;
}) {
  const [i, setI] = useState(0);
  const items = notifications.length
    ? notifications.slice(0, 3)
    : [{ id: "welcome", title: "Notification", body: "Welcome to PaySplit. Your next step is to complete onboarding so we can start splitting your salary.", href: "/kyc" } as Pick<AppNotification, "id" | "title" | "body" | "href">];
  const n = items[i % items.length]!;

  return (
    <section className="hero-gradient relative -mt-6 ml-[calc(50%-50vw)] w-screen overflow-hidden text-white lg:-mt-8">
      <div className="relative mx-auto flex max-w-[1360px] flex-col gap-8 px-4 pt-10 pb-8 lg:min-h-[220px] lg:flex-row lg:items-end lg:justify-between lg:px-8">
        <div className="lg:pb-2">
          <h1 className="font-display text-[1.75rem] leading-9 md:text-h1">
            {greeting}, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-white/70">{dateLabel}</p>
        </div>

        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur lg:absolute lg:top-8 lg:left-1/2 lg:-translate-x-1/2">
          <div className="flex items-center justify-between text-xs text-white/70">
            <span className="inline-flex items-center gap-1.5">
              <Bell className="size-3.5" /> Notification
            </span>
            <Link href={n.href ?? "/notifications"} className="inline-flex items-center gap-0.5 text-brand-400 hover:underline">
              View <ChevronRight className="size-3.5" />
            </Link>
          </div>
          <p className="mt-3 line-clamp-3 min-h-[4.5rem] text-[15px] leading-6">{"title" in n && n.title !== "Notification" ? <><span className="font-medium">{n.title}.</span> {n.body}</> : n.body}</p>
          {items.length > 1 ? (
            <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Notifications">
              {items.map((x, k) => (
                <button key={x.id} type="button" role="tab" aria-selected={k === i} aria-label={`Notification ${k + 1}`} onClick={() => setI(k)} className={cn("h-1 rounded-full transition-all", k === i ? "w-6 bg-brand-400" : "w-3 bg-white/30")} />
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex gap-3">
          <LinkButton href="/statements" variant="dark" size="sm" icon={<Download className="size-4" />}>
            Export
          </LinkButton>
          {hasWallets ? (
            <LinkButton href="/split-rules?new=1" size="sm" icon={<Plus className="size-4" />}>
              Create Rule
            </LinkButton>
          ) : (
            <LinkButton href="/destination?new=wallet" size="sm" icon={<Plus className="size-4" />}>
              Create Wallet
            </LinkButton>
          )}
        </div>
      </div>
    </section>
  );
}
