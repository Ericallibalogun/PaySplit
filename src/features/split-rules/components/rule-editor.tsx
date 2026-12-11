"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { SuccessDialog, useToast } from "@/components/feedback";
import type { Beneficiary, SplitRule, Wallet } from "@/lib/types";
import { RuleForm } from "./rule-form";

/** Create / edit page body. Fixes Figma's copied success text ("wallet created"). */
export function RuleEditor(props: { wallets: Wallet[]; beneficiaries: Beneficiary[]; rule?: SplitRule; salary: number; allocatedBpsExcludingThis: number }) {
  const router = useRouter();
  const toast = useToast();
  const [created, setCreated] = useState(false);
  return (
    <Card className="mx-auto max-w-2xl px-6 pt-6">
      <RuleForm
        {...props}
        submitLabel={props.rule ? "Save changes" : "Create Split Rule"}
        secondary={<Button variant="outline" block onClick={() => router.back()}>Cancel</Button>}
        onSaved={() => {
          if (props.rule) {
            toast({ tone: "success", message: "Rule updated" });
            router.push("/split-rules");
          } else setCreated(true);
        }}
      />
      <div className="h-6" />
      <SuccessDialog
        open={created}
        onClose={() => router.push("/split-rules")}
        title="Split rule created"
        description="It will run automatically the next time your salary lands."
        actions={<Button block onClick={() => router.push("/split-rules")}>View split rules</Button>}
      />
    </Card>
  );
}
