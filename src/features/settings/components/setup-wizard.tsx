"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BriefcaseBusiness, FileUser, RefreshCw, Wallet as WalletIcon } from "lucide-react";
import { Button, HorizontalStepper, Input, MoneyInput, Select } from "@/components/ui";
import { SuccessDialog } from "@/components/feedback";
import type { Bank, Beneficiary, Wallet } from "@/lib/types";
import { WalletForm } from "@/features/wallets/components/wallet-form";
import { BeneficiaryForm } from "@/features/beneficiaries/components/beneficiary-form";
import { RuleForm } from "@/features/split-rules/components/rule-form";
import { saveIncome } from "../actions";
import { ordinal } from "@/lib/utils";

const STEPS = [
  { label: "Income", sub: "Salary Info", icon: <BriefcaseBusiness className="size-4" /> },
  { label: "Wallets", sub: "Savings Pocket", icon: <WalletIcon className="size-4" /> },
  { label: "Recipients", sub: "Beneficiary", icon: <FileUser className="size-4" /> },
  { label: "Rules", sub: "Split Strategy", icon: <RefreshCw className="size-4" /> },
];
const TITLES = ["Salary Income Source", "Create First Wallet", "Create First Recipient/Beneficiary", "Create First Split Rule"];


/** Figma "Configure your Salary Partitions" modal (4 steps). */
export function SetupWizard({ banks, initial }: { banks: Bank[]; initial: { employer: string | null; salary: number | null; payday: number | null } }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [salary, setSalary] = useState<number | null>(initial.salary);
  const [employer, setEmployer] = useState(initial.employer ?? "");
  const [payday, setPayday] = useState(initial.payday ?? 25);
  const [incomeErrors, setIncomeErrors] = useState<Record<string, string>>({});
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  const next = () => setStep((s) => Math.min(s + 1, 3));
  const back = () => setStep((s) => Math.max(s - 1, 0));
  const backBtn = <Button variant="outline" block onClick={back}>Go Back</Button>;

  return (
    <div className="w-full max-w-[560px] overflow-hidden rounded-[20px] bg-surface shadow-2xl">
      <div className="bg-gradient-to-b from-gray-100 to-surface px-6 pt-7 pb-5 text-center">
        <h1 className="font-sans text-h3 font-semibold">Configure your Salary Partitions</h1>
        <p className="mt-1 text-sm text-gray-700">Complete 4 steps to activate automated payroll distribution.</p>
        <div className="mt-5">
          <HorizontalStepper steps={STEPS} current={step} />
        </div>
      </div>
      <div className="px-6 pb-6">
        <h2 className="mb-4 font-sans text-base font-medium">{TITLES[step]}</h2>

        {step === 0 ? (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await saveIncome({ employer, monthlySalary: salary, payday });
                if (r.status === "success") next();
                else if (r.status === "error") setIncomeErrors(r.fieldErrors ?? {});
              });
            }}
          >
            <div className="space-y-4">
              <Input label="Employer" placeholder="e.g Talent Nation" value={employer} onChange={(e) => setEmployer(e.target.value)} error={incomeErrors.employer} />
              <div className="grid gap-4 sm:grid-cols-2">
                <MoneyInput label="Monthly Salary Amount" placeholder="850,000" value={salary} onChange={setSalary} error={incomeErrors.monthlySalary} />
                <Select
                  label="Expected Payday Day of Month"
                  value={String(payday)}
                  onChange={(e) => setPayday(Number(e.target.value))}
                  options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) }))}
                />
              </div>
            </div>
            <div className="-mx-6 mt-6 flex gap-3 border-t border-gray-100 px-6 pt-5">
              <Button variant="outline" block onClick={() => router.push("/dashboard?demo=empty")}>Skip</Button>
              <Button type="submit" block loading={pending}>Next</Button>
            </div>
          </form>
        ) : null}

        {step === 1 ? (
          <WalletForm
            submitLabel="Next"
            secondary={backBtn}
            onSaved={(id) => {
              setWallets([{ id, name: "New wallet", category: "savings", color: "#34C759", balance: 0, target: null, ruleId: null, createdAt: new Date().toISOString() }]);
              next();
            }}
          />
        ) : null}

        {step === 2 ? (
          <BeneficiaryForm
            banks={banks}
            submitLabel="Add Beneficiary"
            secondary={backBtn}
            onSaved={(id) => {
              setBeneficiaries([{ id, name: "New beneficiary", nickname: null, bankCode: "", bankName: "", accountNumber: "0000000000", category: "family", narration: null, ruleId: null, nextSplitDate: null, totalSent: 0, createdAt: new Date().toISOString() }]);
              next();
            }}
          />
        ) : null}

        {step === 3 ? (
          <RuleForm
            wallets={wallets}
            beneficiaries={beneficiaries}
            salary={salary ?? 0}
            allocatedBpsExcludingThis={0}
            submitLabel="Complete Setup & Launch Dashboard"
            secondary={backBtn}
            onSaved={() => setDone(true)}
          />
        ) : null}
      </div>

      <SuccessDialog
        open={done}
        onClose={() => router.push("/dashboard")}
        title="You're all set"
        description="Your first split rule is live. We'll split your next salary as soon as it lands."
        actions={<Button block onClick={() => router.push("/dashboard")}>Go to Dashboard</Button>}
      />
    </div>
  );
}
