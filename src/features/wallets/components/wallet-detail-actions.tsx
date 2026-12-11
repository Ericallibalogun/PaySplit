"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowLeftRight, Pencil, Trash2 } from "lucide-react";
import { ActionMenu, Alert, Button, Modal, MoneyInput } from "@/components/ui";
import { ConfirmDialog, useToast } from "@/components/feedback";
import { formatNaira } from "@/lib/money";
import type { Wallet } from "@/lib/types";
import { deleteWallet, moveFromWallet } from "../actions";
import { WalletForm } from "./wallet-form";

export function WalletDetailActions({ wallet }: { wallet: Wallet }) {
  const router = useRouter();
  const toast = useToast();
  const [modal, setModal] = useState<"edit" | "move" | "delete" | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" icon={<Pencil className="size-4" />} onClick={() => setModal("edit")}>
        Edit Wallet
      </Button>
      <Button size="sm" icon={<ArrowLeftRight className="size-4" />} onClick={() => setModal("move")}>
        Move
      </Button>
      <ActionMenu items={[{ label: "Delete wallet", icon: <Trash2 className="size-4" />, onSelect: () => setModal("delete"), danger: true }]} />

      <Modal open={modal === "edit"} onClose={() => setModal(null)} title="Edit wallet">
        <WalletForm
          wallet={wallet}
          submitLabel="Save changes"
          onSaved={() => {
            setModal(null);
            toast({ tone: "success", message: "Wallet updated" });
          }}
        />
      </Modal>

      <Modal open={modal === "move"} onClose={() => setModal(null)} title="Move money to spend balance" description={`Available in ${wallet.name}: ${formatNaira(wallet.balance)}`} size="sm">
        <MoneyInput label="Amount" value={amount} onChange={(v) => { setAmount(v); setError(undefined); }} error={error} />
        <Alert className="mt-4">Money moves instantly to your salary account balance, where you can spend or withdraw it.</Alert>
        <Button
          className="mt-5"
          block
          loading={pending}
          onClick={() =>
            start(async () => {
              if (!amount || amount > wallet.balance) return setError(amount ? "That's more than this wallet holds" : "Enter an amount");
              const r = await moveFromWallet({ id: wallet.id, amount, to: "spend" });
              if (r.status === "success") {
                setModal(null);
                toast({ tone: "success", message: `${formatNaira(amount)} moved to your spend balance` });
              } else if (r.status === "error") setError(r.fieldErrors?.amount ?? r.message);
            })
          }
        >
          Move money
        </Button>
      </Modal>

      <ConfirmDialog
        open={modal === "delete"}
        onClose={() => setModal(null)}
        title={`Delete ${wallet.name}?`}
        description={wallet.balance > 0 ? `${formatNaira(wallet.balance)} will move back to your spend balance, and any rule funding this wallet will be paused.` : "Any rule funding this wallet will be paused. This can't be undone."}
        confirmLabel="Delete wallet"
        destructive
        loading={pending}
        onConfirm={() =>
          start(async () => {
            await deleteWallet(wallet.id);
            toast({ tone: "success", message: "Wallet deleted" });
            router.push("/destination");
          })
        }
      />
    </div>
  );
}
