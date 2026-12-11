"use client";

import { useState } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { useToast } from "@/components/feedback";
import { formatNaira } from "@/lib/money";
import type { VirtualAccount } from "@/lib/types";

/** Salary account balance with hide toggle and the "account details" modal. */
export function BalanceCard({ account, holder }: { account: VirtualAccount | null; holder: string }) {
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const balance = account?.balance ?? 0;

  return (
    <div className="flex flex-col justify-center py-2">
      <p className="text-sm text-gray-700">Salary Account Balance</p>
      <div className="mt-2 flex items-center gap-3">
        <p className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">{hidden ? "₦ ••••••" : formatNaira(balance).replace(/\.00$/, ".00")}</p>
        <button type="button" onClick={() => setHidden((h) => !h)} aria-label={hidden ? "Show balance" : "Hide balance"} className="rounded-full p-1 text-gray-700 hover:bg-gray-100">
          {hidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-600">
        {account ? (
          <>
            *****{account.accountNumber.slice(-4)} {holder} ·{" "}
            <button type="button" className="text-brand-500 hover:underline" onClick={() => setOpen(true)}>
              View Account Details
            </button>
          </>
        ) : (
          "Complete KYC to get your dedicated salary account."
        )}
      </p>

      {account ? (
        <Modal open={open} onClose={() => setOpen(false)} title="Salary account details" description="Give these details to your employer's payroll team. Any salary paid here is split by your rules." size="sm">
          <dl className="divide-y divide-gray-100 rounded-xl border border-gray-100">
            {[
              ["Bank", account.bankName],
              ["Account number", account.accountNumber],
              ["Account name", account.accountName],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-sm text-gray-600">{k}</dt>
                <dd className="text-right text-sm font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <Button
            className="mt-5"
            block
            icon={<Copy className="size-4" />}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${account.bankName} ${account.accountNumber} ${account.accountName}`);
                toast({ tone: "success", message: "Account details copied" });
              } catch {
                toast({ tone: "error", message: "Couldn't copy. Select the text instead." });
              }
            }}
          >
            Copy details
          </Button>
        </Modal>
      ) : null}
    </div>
  );
}
