"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Copy, Eye, EyeOff } from "lucide-react";
import { Button, Input, Modal } from "@/components/ui";
import { LogoOverlay, useToast } from "@/components/feedback";
import { formatNaira } from "@/lib/money";
import type { VirtualAccount } from "@/lib/types";
import { openVirtualAccount } from "@/features/kyc/actions";
import { startTestSalaryPayment } from "@/features/payments/actions";

/** Salary account balance with hide toggle and the "account details" modal. */
export function BalanceCard({ account, holder, verified = false }: { account: VirtualAccount | null; holder: string; verified?: boolean }) {
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const [opening, startOpening] = useTransition();
  const [funding, setFunding] = useState(false);
  const [amount, setAmount] = useState(account?.testFunding ? String(account.testFunding.suggestedAmount / 100) : "");
  const [amountError, setAmountError] = useState<string>();
  const [paying, startPaying] = useTransition();
  const balance = account?.balance ?? 0;

  return (
    <div className="flex flex-col justify-center py-2">
      {paying ? <LogoOverlay label="Opening Paystack checkout…" /> : opening ? <LogoOverlay label="Opening your salary account…" /> : null}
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
            {account.testFunding ? (
              <>
                {" "}·{" "}
                <button type="button" className="text-brand-500 hover:underline" onClick={() => setFunding(true)}>
                  Pay in salary (test)
                </button>
              </>
            ) : null}
          </>
        ) : verified ? (
          <>
            You&apos;re verified. Your salary account isn&apos;t open yet ·{" "}
            <button
              type="button"
              disabled={opening}
              className="text-brand-500 hover:underline disabled:text-gray-400"
              onClick={() =>
                startOpening(async () => {
                  const r = await openVirtualAccount();
                  if (r.status === "error") toast({ tone: "error", message: r.message ?? "Try again shortly" });
                  router.refresh();
                })
              }
            >
              {opening ? "Opening…" : "Open account"}
            </button>
          </>
        ) : (
          "Complete KYC to get your dedicated salary account."
        )}
      </p>

      {account?.testFunding ? (
        <Modal
          open={funding}
          onClose={() => setFunding(false)}
          title="Pay in a test salary"
          description={
            account.testFunding.simulated
              ? "Paystack hasn't enabled dedicated accounts for this test business, so salary is paid in through Paystack's test checkout instead. Use test card 4084 0840 8408 4081, any future expiry, CVV 408, PIN 0000, OTP 123456."
              : "Opens Paystack's test checkout. Use test card 4084 0840 8408 4081, any future expiry, CVV 408, PIN 0000, OTP 123456."
          }
          size="sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const kobo = Math.round(Number(amount.replace(/[^\d.]/g, "")) * 100);
              startPaying(async () => {
                setAmountError(undefined);
                const r = await startTestSalaryPayment({ amount: kobo });
                if (r.status === "success" && r.data) window.location.assign(r.data.url);
                else if (r.status === "error") {
                  if (r.fieldErrors?.amount) setAmountError(r.fieldErrors.amount);
                  else toast({ tone: "error", message: r.message ?? "Couldn't start the payment" });
                }
              });
            }}
          >
            <Input label="Amount (₦)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={amountError} />
            <Button type="submit" className="mt-5" block loading={paying} icon={<Banknote className="size-4" />}>
              Continue to Paystack
            </Button>
          </form>
        </Modal>
      ) : null}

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
