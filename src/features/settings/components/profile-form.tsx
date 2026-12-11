"use client";

import { useState, useTransition } from "react";
import { Button, Input, MoneyInput, Select } from "@/components/ui";
import { useToast } from "@/components/feedback";
import type { User } from "@/lib/types";
import { ordinal } from "@/lib/utils";
import { saveIncome, saveProfile } from "../actions";

/** Figma Profile & Setting: "Personal details" + "Salary Income Source" sections, saved together. */
export function ProfileForm({ user }: { user: User }) {
  const toast = useToast();
  const [firstName, setFirst] = useState(user.firstName);
  const [lastName, setLast] = useState(user.lastName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [employer, setEmployer] = useState(user.employer ?? "");
  const [salary, setSalary] = useState<number | null>(user.monthlySalary);
  const [payday, setPayday] = useState(user.payday ?? 25);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const [p, i] = await Promise.all([saveProfile({ firstName, lastName, phone }), saveIncome({ employer, monthlySalary: salary, payday })]);
          const errs = { ...(p.status === "error" ? p.fieldErrors : {}), ...(i.status === "error" ? i.fieldErrors : {}) };
          setErrors(errs);
          if (Object.keys(errs).length === 0) toast({ tone: "success", message: "Profile updated" });
        });
      }}
    >
      <Section id="personal" title="Personal details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" value={firstName} onChange={(e) => setFirst(e.target.value)} error={errors.firstName} />
          <Input label="Last name" value={lastName} onChange={(e) => setLast(e.target.value)} error={errors.lastName} />
          <Input label="Email address" value={user.email} disabled hint="Contact support to change your email." />
          <Input label="Phone Number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} placeholder="+234 803 123 4567" />
        </div>
      </Section>
      <Section id="income" title="Salary Income Source" className="mt-6">
        <div className="space-y-4">
          <Input label="Employer" placeholder="e.g Talent Nation" value={employer} onChange={(e) => setEmployer(e.target.value)} error={errors.employer} />
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput label="Monthly Salary Amount" placeholder="850,000" value={salary} onChange={setSalary} error={errors.monthlySalary} hint="Baseline for percentage rules." />
            <Select
              label="Expected Payday Day of Month"
              value={String(payday)}
              onChange={(e) => setPayday(Number(e.target.value))}
              options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) }))}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <Button type="submit" size="sm" loading={pending}>
            Save changes
          </Button>
        </div>
      </Section>
    </form>
  );
}

/** Grey section shell with a white inner panel, as in the Figma settings column. */
export function Section({ id, title, children, className, action }: { id?: string; title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-24 ${className ?? ""}`}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-sans text-base font-medium text-ink">{title}</h2>
        {action}
      </div>
      <div className="rounded-2xl border border-gray-100 bg-surface p-4">{children}</div>
    </section>
  );
}
