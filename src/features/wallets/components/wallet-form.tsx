"use client";

import { useState, useTransition } from "react";
import { Alert, Button, Input, MoneyInput, Select } from "@/components/ui";
import { accentColors, walletCategories } from "@/lib/options";
import type { Wallet, WalletCategory } from "@/lib/types";
import { saveWallet } from "../actions";

/** Figma "Create First Wallet" / "Create New Wallet". Used in setup and Destinations. */
export function WalletForm({
  wallet,
  onSaved,
  secondary,
  withRuleButton,
  submitLabel = "Create wallet",
}: {
  wallet?: Wallet;
  onSaved: (id: string, intent: "save" | "rule", saved: { name: string; category: WalletCategory; color: string; target: number | null }) => void;
  secondary?: React.ReactNode;
  submitLabel?: string;
  /** Figma create modals: "Save" + "Create Rule" (saves, then opens the rule form). */
  withRuleButton?: boolean;
}) {
  const [name, setName] = useState(wallet?.name ?? "");
  const [category, setCategory] = useState<WalletCategory>(wallet?.category ?? "emergency");
  const [target, setTarget] = useState<number | null>(wallet?.target ?? null);
  const [noTarget, setNoTarget] = useState(wallet ? wallet.target === null : false);
  const [color, setColor] = useState(wallet?.color ?? "#34C759");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const intent = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "rule" ? "rule" : "save";
        start(async () => {
          const r = await saveWallet({ id: wallet?.id, name, category, color, noTarget, target: noTarget ? null : target });
          if (r.status === "success") onSaved(r.data!.id, intent, { name, category, color, target: noTarget ? null : target });
          else if (r.status === "error") {
            setErrors(r.fieldErrors ?? {});
            setFormError(r.message);
          }
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Wallet Name *" placeholder="e.g Children school fees" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Select label="Select Category" value={category} onChange={(e) => setCategory(e.target.value as WalletCategory)} options={walletCategories} />
        <div>
          <MoneyInput label="Budget Target Amount (₦)" placeholder="e.g 1,500,000" value={target} onChange={setTarget} disabled={noTarget} error={errors.target} />
          <label className="mt-2 flex items-center gap-2 text-sm text-gray-800">
            <input type="checkbox" checked={noTarget} onChange={(e) => setNoTarget(e.target.checked)} className="size-4 accent-brand-500" />
            No Targeted Amount
          </label>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-gray-850">Accent Color</legend>
          <div className="flex h-12 items-center gap-2">
            {accentColors.map((c) => (
              <label key={c.value} className="cursor-pointer" title={c.label}>
                <input type="radio" name="color" value={c.value} checked={color === c.value} onChange={() => setColor(c.value)} className="peer sr-only" />
                <span className="block size-7 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500" style={{ background: c.value }} />
                <span className="sr-only">{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {formError ? <Alert tone="error" className="mt-4">{formError}</Alert> : null}
      <div className="-mx-6 mt-6 flex gap-3 border-t border-gray-100 px-6 pt-5">
        {secondary}
        {withRuleButton ? (
          <Button type="submit" value="rule" variant="outline" block disabled={pending}>
            Create Rule
          </Button>
        ) : null}
        <Button type="submit" value="save" block loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
