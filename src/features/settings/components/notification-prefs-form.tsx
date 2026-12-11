"use client";

import { useState, useTransition } from "react";
import { Segmented, Toggle } from "@/components/ui";
import { useToast } from "@/components/feedback";
import type { NotificationChannel, NotificationEvent, NotificationPrefs } from "@/lib/types";
import { saveNotificationPrefs } from "../actions";

const events: [NotificationEvent, string][] = [
  ["salaryReceived", "When my salary lands in my PaySplit account"],
  ["splitCompleted", "A summary after my split rules run"],
  ["splitFailed", "When a transfer or rule can't run"],
  ["security", "New sign-ins and password changes (always on)"],
];

/** Figma: Notifications section with Push Notifications / SMS Alerts / Email Notifications tabs. */
export function NotificationPrefsForm({ prefs: initial }: { prefs: NotificationPrefs }) {
  const [prefs, setPrefs] = useState(initial);
  const [channel, setChannel] = useState<NotificationChannel>("push");
  const [, start] = useTransition();
  const toast = useToast();

  const set = (k: NotificationEvent, v: boolean) => {
    const prev = prefs;
    const next = { ...prefs, [channel]: { ...prefs[channel], [k]: v } };
    setPrefs(next);
    start(async () => {
      const r = await saveNotificationPrefs(next);
      if (r.status !== "success") {
        setPrefs(prev);
        toast({ tone: "error", message: "Couldn't save. Try again." });
      }
    });
  };

  return (
    <div>
      <Segmented
        size="sm"
        label="Notification channel"
        value={channel}
        onChange={setChannel}
        options={[
          { value: "push", label: "Push Notifications" },
          { value: "sms", label: "SMS Alerts" },
          { value: "email", label: "Email Notifications" },
        ]}
      />
      <ul className="mt-3 space-y-3">
        {events.map(([k, label]) => (
          <li key={k} className="flex items-center justify-between gap-4 text-sm">
            <span>{label}</span>
            <Toggle label={label} checked={prefs[channel][k]} onChange={(v) => set(k, v)} disabled={k === "security"} />
          </li>
        ))}
      </ul>
    </div>
  );
}
