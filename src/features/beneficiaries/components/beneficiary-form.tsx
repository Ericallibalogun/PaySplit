"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Alert, Button, Input, Select } from "@/components/ui";
import { beneficiaryCategories } from "@/lib/options";
import type { Bank, Beneficiary, BeneficiaryCategory } from "@/lib/types";
import { resolveAccountName, saveBeneficiary } from "../actions";

/** Figma "Create First Recipient/Beneficiary" and "Add Beneficiary" (button label fixed: Figma said "Create Split Rule"). */
export function BeneficiaryForm({
  banks,
  beneficiary,
  onSaved,
  secondary,
  withRuleButton,
  submitLabel = "Add beneficiary",
}: {
  banks: Bank[];
  beneficiary?: Beneficiary;
  onSaved: (id: string, intent: "save" | "rule", saved: { name: string; bankCode: string; accountNumber: string; category: BeneficiaryCategory; narration: string | null }) => void;
  secondary?: React.ReactNode;
  submitLabel?: string;
  /** Figma create modals: "Save" + "Create Rule" (saves, then opens the rule form). */
  withRuleButton?: boolean;
}) {
  const [bankCode, setBankCode] = useState(beneficiary?.bankCode ?? "");
  const [accountNumber, setAccountNumber] = useState(beneficiary?.accountNumber ?? "");
  const [accountName, setAccountName] = useState(beneficiary?.name ?? "");
  const [lookup, setLookup] = useState<"idle" | "loading" | "ok" | "error">(beneficiary ? "ok" : "idle");
  const [lookupError, setLookupError] = useState<string>();
  const [category, setCategory] = useState<BeneficiaryCategory>(beneficiary?.category ?? "family");
  const [narration, setNarration] = useState(beneficiary?.narration ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  // Resolve account name once bank + 10 digits are present (Paystack /bank/resolve later).
  useEffect(() => {
    if (!bankCode || accountNumber.length !== 10) return;
    if (beneficiary && bankCode === beneficiary.bankCode && accountNumber === beneficiary.accountNumber) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start of an async lookup
    setLookup("loading");
    resolveAccountName({ bankCode, accountNumber }).then((r) => {
      if (!live) return;
      if (r.status === "success") {
        setAccountName(r.data!.accountName);
        setLookup("ok");
      } else {
        setAccountName("");
        setLookup("error");
        setLookupError(r.status === "error" ? r.message : undefined);
      }
    });
    return () => {
      live = false;
    };
  }, [bankCode, accountNumber, beneficiary]);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const intent = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "rule" ? "rule" : "save";
        start(async () => {
          const r = await saveBeneficiary({ id: beneficiary?.id, bankCode, accountNumber, accountName, category, narration: narration || undefined });
          if (r.status === "success") onSaved(r.data!.id, intent, { name: accountName, bankCode, accountNumber, category, narration: narration || null });
          else if (r.status === "error") setErrors(r.fieldErrors ?? {});
        });
      }}
    >
      <div className="space-y-4 rounded-xl border border-gray-100 p-4">
        <Select
          label="Bank Name *"
          value={bankCode}
          placeholder="e.g Access bank"
          onChange={(e) => {
            setBankCode(e.target.value);
            setLookup("idle");
          }}
          options={banks.map((b) => ({ value: b.code, label: b.name }))}
          error={errors.bankCode}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Input
              label="Account Number (10 Digits)"
              inputMode="numeric"
              maxLength={10}
              placeholder="e.g 1234567898"
              value={accountNumber}
              onChange={(e) => {
                setAccountNumber(e.target.value.replace(/\D/g, ""));
                setLookup("idle");
                setAccountName("");
              }}
              error={errors.accountNumber}
            />
            <p className="mt-1.5 min-h-5 text-sm" aria-live="polite">
              {lookup === "loading" ? (
                <span className="inline-flex items-center gap-1.5 text-gray-600">
                  <Loader2 className="size-3.5 animate-spin" /> Confirming account name…
                </span>
              ) : lookup === "ok" ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1f8a3b]">
                  {accountName} <CheckCircle2 className="size-4" />
                </span>
              ) : lookup === "error" ? (
                <span className="text-danger">{lookupError}</span>
              ) : null}
            </p>
          </div>
          <Select label="Select Category" value={category} onChange={(e) => setCategory(e.target.value as BeneficiaryCategory)} options={beneficiaryCategories} />
        </div>
        <Input label="Payment Narration / Reference Note (optional)" placeholder="e.g., payment for rent" value={narration} onChange={(e) => setNarration(e.target.value)} error={errors.narration} />
      </div>
      {errors.accountName && lookup !== "error" ? <Alert tone="error" className="mt-4">{errors.accountName}</Alert> : null}
      <div className="-mx-6 mt-6 flex gap-3 border-t border-gray-100 px-6 pt-5">
        {secondary}
        {withRuleButton ? (
          <Button type="submit" value="rule" variant="outline" block disabled={pending}>
            Create Rule
          </Button>
        ) : null}
        <Button type="submit" value="save" block loading={pending} disabled={lookup !== "ok"}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
