"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ArrowRight, Eye, Landmark, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { Avatar, Button, Card, Chip, MobileList, MobileRow, Modal, Pagination, ProgressBar, SearchBox, Segmented, Table, TableCard, Td, Th, usePaged } from "@/components/ui";
import { ConfirmDialog, EmptyState, SuccessDialog, useToast } from "@/components/feedback";
import { categoryLabel } from "@/lib/options";
import { formatNaira } from "@/lib/money";
import type { Bank, Beneficiary, SplitRule, Transaction, Wallet } from "@/lib/types";
import { formatDate, maskAccount } from "@/lib/utils";
import { WalletForm } from "./wallet-form";
import { BeneficiaryForm } from "@/features/beneficiaries/components/beneficiary-form";
import { deleteBeneficiary } from "@/features/beneficiaries/actions";
import { ActivityTable } from "@/features/transactions/components/activity-table";
import { IconBtn } from "@/features/split-rules/components/rules-view";

type Tab = "wallets" | "beneficiaries";

/** Figma "Destinations": Wallets | Beneficiary switcher, wallet cards + All Wallet Activity, All Beneficiary table. */
export function DestinationView({
  wallets,
  beneficiaries: initialBeneficiaries,
  rules,
  banks,
  transactions,
  initialTab,
  openNew,
}: {
  wallets: Wallet[];
  beneficiaries: Beneficiary[];
  rules: SplitRule[];
  banks: Bank[];
  transactions: Transaction[];
  initialTab: Tab;
  openNew: Tab | null;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [creating, setCreating] = useState<Tab | null>(openNew);
  const [created, setCreated] = useState<{ kind: Tab; id: string } | null>(null);
  const [beneficiaries, setBeneficiaries] = useState(initialBeneficiaries);

  const afterSave = (kind: Tab) => (id: string, intent: "save" | "rule") => {
    setCreating(null);
    if (intent === "rule") router.push(`/split-rules?${kind === "wallets" ? "wallet" : "beneficiary"}=${id}`);
    else setCreated({ kind, id });
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Destination type"
          value={tab}
          onChange={setTab}
          options={[
            { value: "wallets", label: "Wallets" },
            { value: "beneficiaries", label: "Beneficiary" },
          ]}
        />
        <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreating(tab)}>
          {tab === "wallets" ? "Create Wallet" : "Add beneficiary"}
        </Button>
      </div>

      {tab === "wallets" ? (
        <>
          {wallets.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {wallets.map((w) => (
                <li key={w.id}>
                  <WalletCard wallet={w} />
                </li>
              ))}
            </ul>
          ) : (
            <Card>
              <EmptyState
                title="No wallet yet"
                description="Wallets are savings pockets your split rules fill automatically every payday."
                action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreating("wallets")}>Create Wallet</Button>}
              />
            </Card>
          )}
          <ActivityTable
            className="mt-6"
            title="All Wallet Activity"
            transactions={transactions.filter((t) => t.kind === "wallet_allocation" || t.kind === "wallet_move")}
            filterLabels={["Money in", "Money out"]}
            emptyTitle="No wallet activity yet"
            emptyDescription="Splits into your wallets and money you move out will show here."
          />
        </>
      ) : (
        <BeneficiaryTable beneficiaries={beneficiaries} rules={rules} banks={banks} onAdd={() => setCreating("beneficiaries")} onRemoved={(id) => setBeneficiaries((all) => all.filter((b) => b.id !== id))} />
      )}

      <Modal open={creating === "wallets"} onClose={() => setCreating(null)} title="Create New Wallet" description="A savings pocket your rules can fill automatically.">
        <WalletForm withRuleButton submitLabel="Save" onSaved={afterSave("wallets")} />
      </Modal>
      <Modal open={creating === "beneficiaries"} onClose={() => setCreating(null)} title="Add Recipient/Beneficiary" description="We'll confirm the account name with the bank before saving.">
        <BeneficiaryForm banks={banks} withRuleButton submitLabel="Save" onSaved={afterSave("beneficiaries")} />
      </Modal>
      <SuccessDialog
        open={!!created}
        onClose={() => setCreated(null)}
        title={created?.kind === "beneficiaries" ? "Beneficiary added" : "Wallet created successfully"}
        description={created?.kind === "beneficiaries" ? "Create a split rule to send money to them automatically every payday." : "Create a split rule to start funding it automatically."}
        actions={
          <>
            <Button variant="outline" block onClick={() => setCreated(null)}>Done</Button>
            <Button block onClick={() => created && router.push(`/split-rules?${created.kind === "wallets" ? "wallet" : "beneficiary"}=${created.id}`)}>Create Split Rule</Button>
          </>
        }
      />
    </>
  );
}

function WalletCard({ wallet: w }: { wallet: Wallet }) {
  const pct = w.target ? (w.balance / w.target) * 100 : null;
  return (
    <Link
      href={`/destination/wallets/${w.id}`}
      className="block h-full rounded-card border border-gray-100 p-5 shadow-card transition-shadow hover:shadow-md"
      style={{ background: `linear-gradient(180deg, ${w.color}26 0%, #ffffff 65%)` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: w.color }}>
            <Target className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{w.name}</p>
            <p className="text-xs text-gray-600">{categoryLabel(w.category)}</p>
          </div>
        </div>
        <p className="text-lg font-semibold tabular-nums">{formatNaira(w.balance)}</p>
      </div>
      <div className="mt-6 flex items-center justify-between text-sm">
        <span className="text-gray-700">{w.target ? <>Target: <span className="font-medium text-ink">{formatNaira(w.target)}</span></> : "No target set"}</span>
        {pct !== null ? <span className="font-medium">{Math.min(100, Math.round(pct))}%</span> : null}
      </div>
      <ProgressBar value={pct ?? 0} tone={pct !== null && pct >= 100 ? "success" : "dark"} striped className="mt-2 h-2.5" />
      <div className="mt-5 flex items-center justify-between text-xs text-gray-600">
        <span>Created: {formatDate(w.createdAt)}</span>
        <span className="inline-flex items-center gap-1 font-medium text-ink">
          View wallet <ArrowRight className="size-3.5" />
        </span>
      </div>
    </Link>
  );
}

type BenFilter = "all" | "active" | "paused";

function BeneficiaryTable({
  beneficiaries,
  rules,
  banks,
  onAdd,
  onRemoved,
}: {
  beneficiaries: Beneficiary[];
  rules: SplitRule[];
  banks: Bank[];
  onAdd: () => void;
  onRemoved: (id: string) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<BenFilter>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Beneficiary | null>(null);
  const [removing, setRemoving] = useState<Beneficiary | null>(null);
  const [pending, start] = useTransition();
  const isActive = (b: Beneficiary) => rules.some((r) => r.id === b.ruleId && r.status === "active");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return beneficiaries.filter(
      (b) =>
        (filter === "all" || (filter === "active") === isActive(b)) &&
        (!term || `${b.name} ${b.nickname ?? ""} ${b.bankName} ${b.accountNumber}`.toLowerCase().includes(term)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beneficiaries, filter, q, rules]);
  const { page, pages, setPage, slice } = usePaged(rows, 10);

  return (
    <TableCard
      title="All Beneficiary"
      toolbar={
        beneficiaries.length ? (
          <>
            <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} label="Search beneficiaries" />
            <Segmented
              size="sm"
              label="Filter beneficiaries"
              value={filter}
              onChange={(v) => { setFilter(v); setPage(1); }}
              options={[
                { value: "all", label: "All" },
                { value: "active", label: "Active" },
                { value: "paused", label: "Paused" },
              ]}
            />
          </>
        ) : null
      }
      footer={
        beneficiaries.length ? (
          <>
            <span>
              Showing {slice.length} of {rows.length} beneficiaries
            </span>
            <Pagination page={page} pages={pages} onChange={setPage} />
          </>
        ) : null
      }
    >
      {beneficiaries.length === 0 ? (
        <EmptyState
          icon={<Landmark className="size-5" />}
          title="No beneficiaries yet"
          description="Add the people and accounts you send money to every month, like family, rent or a cooperative."
          action={<Button size="sm" icon={<Plus className="size-4" />} onClick={onAdd}>Add beneficiary</Button>}
        />
      ) : slice.length === 0 ? (
        <EmptyState title="No matching beneficiaries" description="Try a different filter or search term." />
      ) : (
        <>
          <MobileList label="Beneficiaries">
            {slice.map((b) => (
              <MobileRow
                key={b.id}
                onClick={() => router.push(`/destination/beneficiaries/${b.id}`)}
                leading={<Avatar name={b.nickname ?? b.name} color="#0F324A" className="size-8 text-[10px]" />}
                title={b.nickname ?? b.name}
                subtitle={`${b.bankName} · ${maskAccount(b.accountNumber)}`}
                meta={
                  <>
                    <Chip>{categoryLabel(b.category)}</Chip>
                    <span>{b.nextSplitDate && isActive(b) ? `Next split ${formatDate(b.nextSplitDate)}` : "Paused"}</span>
                  </>
                }
                actions={
                  <>
                    <IconBtn label={`Edit ${b.nickname ?? b.name}`} onClick={() => setEditing(b)}>
                      <Pencil className="size-4" />
                    </IconBtn>
                    <IconBtn label={`Delete ${b.nickname ?? b.name}`} onClick={() => setRemoving(b)} danger>
                      <Trash2 className="size-4" />
                    </IconBtn>
                  </>
                }
              />
            ))}
          </MobileList>
        <Table withMobileList>
          <thead>
            <tr>
              <Th>Recipient/Entity</Th>
              <Th>Bank Name</Th>
              <Th>Account Number</Th>
              <Th>Category</Th>
              <Th>Next split</Th>
              <Th className="text-right">Action</Th>
            </tr>
          </thead>
          <tbody>
            {slice.map((b) => (
              <tr key={b.id} className="group">
                <Td>
                  <Link href={`/destination/beneficiaries/${b.id}`} className="flex items-center gap-2.5 hover:underline">
                    <Avatar name={b.nickname ?? b.name} color="#0F324A" className="size-7 text-[10px]" />
                    <span>
                      <span className="block font-medium text-ink">{b.nickname ?? b.name}</span>
                      {b.nickname ? <span className="block text-xs text-gray-600">{b.name}</span> : null}
                    </span>
                  </Link>
                </Td>
                <Td>{b.bankName}</Td>
                <Td className="tabular-nums">{maskAccount(b.accountNumber)}</Td>
                <Td>
                  <Chip>{categoryLabel(b.category)}</Chip>
                </Td>
                <Td className="text-gray-700">{b.nextSplitDate && isActive(b) ? formatDate(b.nextSplitDate) : "Paused"}</Td>
                <Td>
                  <span className="flex justify-end gap-1">
                    <IconBtn label={`View ${b.nickname ?? b.name}`} onClick={() => router.push(`/destination/beneficiaries/${b.id}`)}>
                      <Eye className="size-4" />
                    </IconBtn>
                    <IconBtn label={`Edit ${b.nickname ?? b.name}`} onClick={() => setEditing(b)}>
                      <Pencil className="size-4" />
                    </IconBtn>
                    <IconBtn label={`Delete ${b.nickname ?? b.name}`} onClick={() => setRemoving(b)} danger>
                      <Trash2 className="size-4" />
                    </IconBtn>
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        </>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit beneficiary">
        {editing ? (
          <BeneficiaryForm
            key={editing.id}
            banks={banks}
            beneficiary={editing}
            submitLabel="Save changes"
            onSaved={() => {
              setEditing(null);
              toast({ tone: "success", message: "Beneficiary updated" });
            }}
          />
        ) : null}
      </Modal>
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.nickname ?? removing?.name}?`}
        description="Rules that send money to this beneficiary will be paused. Past transfers stay in your history."
        confirmLabel="Remove beneficiary"
        destructive
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!removing) return;
            await deleteBeneficiary(removing.id);
            onRemoved(removing.id);
            toast({ tone: "success", message: "Beneficiary removed" });
            setRemoving(null);
          })
        }
      />
    </TableCard>
  );
}
