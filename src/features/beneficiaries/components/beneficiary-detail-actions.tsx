"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { ActionMenu, Modal } from "@/components/ui";
import { ConfirmDialog, useToast } from "@/components/feedback";
import type { Bank, Beneficiary } from "@/lib/types";
import { deleteBeneficiary } from "../actions";
import { BeneficiaryForm } from "./beneficiary-form";

export function BeneficiaryDetailActions({ beneficiary, banks }: { beneficiary: Beneficiary; banks: Bank[] }) {
  const router = useRouter();
  const toast = useToast();
  const [modal, setModal] = useState<"edit" | "delete" | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <ActionMenu
        items={[
          { label: "Edit beneficiary", icon: <Pencil className="size-4" />, onSelect: () => setModal("edit") },
          { label: "Delete beneficiary", icon: <Trash2 className="size-4" />, onSelect: () => setModal("delete"), danger: true },
        ]}
      />
      <Modal open={modal === "edit"} onClose={() => setModal(null)} title="Edit beneficiary">
        <BeneficiaryForm
          banks={banks}
          beneficiary={beneficiary}
          submitLabel="Save changes"
          onSaved={() => {
            setModal(null);
            toast({ tone: "success", message: "Beneficiary updated" });
          }}
        />
      </Modal>
      <ConfirmDialog
        open={modal === "delete"}
        onClose={() => setModal(null)}
        title={`Remove ${beneficiary.nickname ?? beneficiary.name}?`}
        description="Rules that send money to this beneficiary will be paused. Past transfers stay in your history."
        confirmLabel="Remove beneficiary"
        destructive
        loading={pending}
        onConfirm={() =>
          start(async () => {
            await deleteBeneficiary(beneficiary.id);
            toast({ tone: "success", message: "Beneficiary removed" });
            router.push("/destination?tab=beneficiaries");
          })
        }
      />
    </div>
  );
}
