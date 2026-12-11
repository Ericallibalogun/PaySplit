"use client";

import { useState, useTransition } from "react";
import { Landmark, PiggyBank } from "lucide-react";
import { Alert, Button, ChoiceCard, Input, MoneyInput, Segmented, Select } from "@/components/ui";
import { formatBps, formatNaira } from "@/lib/money";
import type { Beneficiary, SplitRule, Wallet } from "@/lib/types";
import { saveRule } from "../actions";

/** Figma "Create First Split Rule" / "Create Split Rule". */
export function RuleForm({
  wallets,
  beneficiaries,
  rule,
  salary,
  allocatedBpsExcludingThis,
  onSaved,
  secondary,
  submitLabel = "Create split rule",
  initialDestination,
}: {
  wallets: Wallet[];
  beneficiaries: Beneficiary[];
  rule?: SplitRule;
  salary: number;
  allocatedBpsExcludingThis: number;
  onSaved: (id: string) => void;
  secondary?: React.ReactNode;
  submitLabel?: string;
  /** Preselect a destination, e.g. after "Create Rule" from the wallet / beneficiary modals. */
  initialDestination?: { type: "wallet" | "beneficiary"; id: string };
}) {
  const [name, setName] = useState(rule?.name ?? "");
  const [priority, setPriority] = useState(rule?.priority ?? 1);
  const [destinationType, setType] = useState<"wallet" | "beneficiary">(rule?.destination.type ?? initialDestination?.type ?? (wallets.length ? "wallet" : "beneficiary"));
  const [destinationId, setDest] = useState(
    rule ? (rule.destination.type === "wallet" ? rule.destination.walletId : rule.destination.beneficiaryId) : initialDestination?.id ?? "",
  );
  const [valueKind, setKind] = useState<"fixed" | "percentage">(rule?.value.kind ?? "fixed");
  const [amount, setAmount] = useState<number | null>(rule?.value.kind === "fixed" ? rule.value.amount : null);
  const [pct, setPct] = useState(rule?.value.kind === "percentage" ? String(rule.value.bps / 100) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const bps = pct ? Math.round(Number(pct) * 100) : null;
  const preview = valueKind === "fixed" ? amount ?? 0 : Math.floor((salary * (bps ?? 0)) / 10000);
  const options =
    destinationType === "wallet"
      ? wallets.map((w) => ({ value: w.id, label: `${w.name} (current bal: ${formatNaira(w.balance)})` }))
      : beneficiaries.map((b) => ({ value: b.id, label: `${b.nickname ?? b.name} · ${b.bankName} ${b.accountNumber.slice(-4)}` }));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveRule({
            id: rule?.id,
            name,
            priority,
            destinationType,
            destinationId,
            valueKind,
            amount: valueKind === "fixed" ? amount : null,
            bps: valueKind === "percentage" ? bps : null,
            salary,
            allocatedBpsExcludingThis,
          });
          if (r.status === "success") onSaved(r.data!.id);
          else if (r.status === "error") setErrors(r.fieldErrors ?? {});
        });
      }}
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <Input label="Rule Name *" placeholder="e.g Payment for gbese" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
          <Select
            label="Priority"
            value={String(priority)}
            onChange={(e) => setPriority(Number(e.target.value))}
            options={Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
            hint="1 runs first"
          />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-gray-850">Destination Type *</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceCard name="destType" value="wallet" checked={destinationType === "wallet"} onChange={() => { setType("wallet"); setDest(""); }} title="Move to Wallet" description="Internal budget, savings account" icon={<PiggyBank className="size-4" />} />
            <ChoiceCard name="destType" value="beneficiary" checked={destinationType === "beneficiary"} onChange={() => { setType("beneficiary"); setDest(""); }} title="Send to Beneficiary" description="External bank payout" icon={<Landmark className="size-4" />} />
          </div>
        </fieldset>
        {options.length ? (
          <Select
            label={destinationType === "wallet" ? "Select Wallet *" : "Select Beneficiary *"}
            value={destinationId}
            placeholder={destinationType === "wallet" ? "Choose a wallet" : "Choose a beneficiary"}
            onChange={(e) => setDest(e.target.value)}
            options={options}
            error={errors.destinationId}
          />
        ) : (
          <Alert tone="info">You don&apos;t have any {destinationType === "wallet" ? "wallets" : "beneficiaries"} yet. Create one first from Destination.</Alert>
        )}
        <div>
          <p className="mb-1.5 text-sm font-medium text-gray-850">Allocation Method &amp; Value *</p>
          <Segmented
            label="Allocation method"
            value={valueKind}
            onChange={setKind}
            options={[
              { value: "fixed", label: "Fix Amount (₦)" },
              { value: "percentage", label: "Percentage (%)" },
            ]}
          />
          <div className="mt-3">
            {valueKind === "fixed" ? (
              <MoneyInput label="Amount" value={amount} onChange={setAmount} error={errors.value} />
            ) : (
              <Input label="Percentage of salary" inputMode="decimal" placeholder="e.g 10" suffix="%" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d.]/g, ""))} error={errors.value} />
            )}
          </div>
          {salary > 0 && preview > 0 ? (
            <p className="mt-2 text-xs text-gray-600">
              Moves about <span className="font-medium text-ink">{formatNaira(preview)}</span> each payday. Already allocated by other rules: {formatBps(allocatedBpsExcludingThis)}.
            </p>
          ) : null}
        </div>
      </div>
      <div className="-mx-6 mt-6 flex gap-3 border-t border-gray-100 px-6 pt-5">
        {secondary}
        <Button type="submit" block loading={pending} disabled={!options.length}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
