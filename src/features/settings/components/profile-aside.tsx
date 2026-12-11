"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, LifeBuoy, Target } from "lucide-react";
import { Avatar, CopyButton, LinkButton, buttonClass } from "@/components/ui";
import { useToast } from "@/components/feedback";
import { categoryLabel } from "@/lib/options";
import { formatNaira } from "@/lib/money";
import type { User, VirtualAccount, Wallet } from "@/lib/types";

/** Figma Profile & Setting left column: profile card, Account Details, Wallets, Here to help. */
export function ProfileAside({ user, account, wallets, memberSince }: { user: User; account: VirtualAccount | null; wallets: Wallet[]; memberSince: string }) {
  const toast = useToast();
  const [photo, setPhoto] = useState<string | null>(null);
  const name = `${user.firstName} ${user.lastName}`;
  return (
    <div className="space-y-4">
      <section className="rounded-card bg-gradient-to-b from-brand-50 to-surface p-5 shadow-card">
        <div className="flex items-center gap-4">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview
            <img src={photo} alt="" className="size-14 rounded-full object-cover" />
          ) : (
            <Avatar name={name} color="#0F324A" className="size-14 text-base" />
          )}
          <div>
            <p className="font-display text-xl font-bold">{name}</p>
            <p className="text-xs text-gray-600">{user.kycStatus === "approved" ? `Tier ${user.kycTier}` : "KYC pending"}</p>
          </div>
        </div>
        <dl className="mt-5 space-y-2 border-t border-gray-100 pt-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-gray-600">Account ID</dt>
            <dd className="flex items-center gap-1 font-medium">
              {user.id.toUpperCase()}
              <CopyButton value={user.id.toUpperCase()} label="Copy account ID" />
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-gray-600">Member since</dt>
            <dd className="font-medium">{memberSince}</dd>
          </div>
        </dl>
        <label className={buttonClass("outline", "sm", "mt-4 w-full cursor-pointer border-brand-300 text-brand-600")}>
          Change profile photo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 2_000_000) return toast({ tone: "error", message: "Choose an image under 2 MB" });
              setPhoto(URL.createObjectURL(file));
              toast({ tone: "success", message: "Profile photo updated" });
            }}
          />
        </label>
      </section>

      <section className="rounded-card border border-gray-100 bg-gray-50/70 p-2 shadow-card">
        <h2 id="account" className="scroll-mt-24 px-3 py-2 font-sans text-base font-medium">Account Details</h2>
        {account ? (
          <div className="rounded-2xl bg-surface p-4">
            <p className="text-xs text-gray-600">Account Number</p>
            <p className="flex items-center justify-between font-display text-[1.75rem] leading-tight font-bold tabular-nums">
              {account.accountNumber}
              <CopyButton value={account.accountNumber} label="Copy account number" />
            </p>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-xs text-gray-600">Account Name</dt>
                <dd className="font-medium">{account.accountName}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-600">Bank Name</dt>
                <dd className="font-medium">{account.bankName}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="rounded-2xl bg-surface p-4 text-sm text-gray-700">
            Complete KYC to get a dedicated salary account.
            <LinkButton href="/kyc" size="sm" block className="mt-3">
              Complete KYC
            </LinkButton>
          </div>
        )}

        <h2 className="mt-2 px-3 py-2 font-sans text-base font-medium">Wallets</h2>
        {wallets.length ? (
          <ul className="space-y-2">
            {wallets.map((w) => (
              <li key={w.id}>
                <Link href={`/destination/wallets/${w.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:opacity-90" style={{ background: `${w.color}1f` }}>
                  <span className="flex size-8 items-center justify-center rounded-lg text-white" style={{ background: w.color }}>
                    <Target className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{w.name}</span>
                    <span className="block text-xs text-gray-600">{categoryLabel(w.category)}</span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{formatNaira(w.balance)}</span>
                  <ChevronRight className="size-4 text-gray-500" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-surface p-4 text-sm text-gray-600">No wallets yet.</p>
        )}

        <h2 className="mt-2 px-3 py-2 font-sans text-base font-medium">Here to help</h2>
        <div className="rounded-2xl bg-surface p-4 text-sm text-gray-700">
          Questions about your account? Our support team is available around the clock.
          <a href="mailto:support@paysplit.app" className="mt-2 flex items-center gap-1 font-medium text-brand-600 hover:underline">
            <LifeBuoy className="size-4" /> Contact support
          </a>
        </div>
      </section>
    </div>
  );
}
