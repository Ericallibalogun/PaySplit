"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Landmark, Pause, PlayCircle, Pencil, PiggyBank, Play, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, MobileList, MobileRow, Modal, Pagination, SearchBox, Segmented, StackedBar, Table, TableCard, Td, Th, usePaged } from "@/components/ui";
import { ConfirmDialog, EmptyState, LogoOverlay, SuccessDialog, useToast } from "@/components/feedback";
import { formatBps, formatNaira, toBps } from "@/lib/money";
import type { Beneficiary, SplitRule, Wallet } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { deleteRule, runSplitNow, setRuleStatus } from "../actions";
import { RuleForm } from "./rule-form";

type Filter = "all" | "active" | "paused";
type Row = SplitRule & { amount: number };
const PALETTE = ["#33A7F5", "#5ED1C8", "#000000", "#1F6493", "#FF9538", "#34C759", "#AF52DE"];

/** Figma Split Rules: salary baseline summary, striped allocation bar, "All Salary Rules" table, Create Split Rule modal. */
export function RulesView({
  rules: initial,
  salary,
  wallets,
  beneficiaries,
  openNew,
}: {
  rules: Row[];
  salary: number;
  wallets: Wallet[];
  beneficiaries: Beneficiary[];
  openNew: { type: "wallet" | "beneficiary"; id: string } | true | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [rules, setRules] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Row | "new" | null>(openNew ? "new" : null);
  const [created, setCreated] = useState(false);
  const [toDelete, setToDelete] = useState<SplitRule | null>(null);
  const [pending, start] = useTransition();
  const [splitting, startSplit] = useTransition();
  const splitNow = () =>
    startSplit(async () => {
      const r = await runSplitNow();
      toast({ tone: r.status === "success" ? "success" : "error", message: (r.status !== "idle" && r.message) || "Split finished" });
      if (r.status === "success") router.refresh();
    });

  const active = rules.filter((r) => r.status === "active");
  const allocated = active.reduce((s, r) => s + r.amount, 0);
  const allocBps = toBps(allocated, salary);
  const remainder = Math.max(0, salary - allocated);
  const over = allocated > salary && salary > 0;

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rules.filter((r) => (filter === "all" || r.status === filter) && (!term || `${r.name} ${r.destinationName}`.toLowerCase().includes(term)));
  }, [rules, filter, q]);
  const { page, pages, setPage, slice } = usePaged(shown, 10);

  const editingRule = editing && editing !== "new" ? editing : undefined;
  const otherBps = toBps(active.filter((r) => r.id !== editingRule?.id).reduce((s, r) => s + r.amount, 0), salary);

  const toggle = (r: SplitRule) =>
    start(async () => {
      const next = r.status === "active" ? "paused" : "active";
      const res = await setRuleStatus(r.id, next);
      if (res.status === "success") {
        setRules((all) => all.map((x) => (x.id === r.id ? { ...x, status: next } : x)));
        toast({ tone: "success", message: next === "paused" ? `${r.name} paused` : `${r.name} resumed` });
      } else toast({ tone: "error", message: "Couldn't update the rule. Try again." });
    });

  const segments = [
    ...active.map((r, i) => ({ label: r.name, value: salary ? (r.amount / salary) * 100 : 0, color: PALETTE[i % PALETTE.length]! })),
    ...(remainder > 0 ? [{ label: "Spend Balance", value: (remainder / salary) * 100, color: "#E1E1E1" }] : []),
  ];

  return (
    <>
      {splitting ? <LogoOverlay label="Running your split…" /> : null}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-sm text-gray-700">Monthly Salary Baseline</p>
            <p className="mt-1 font-display text-[2rem] leading-tight font-bold tabular-nums">{formatNaira(salary)}</p>
          </div>
          <dl className="flex gap-8 text-right">
            <div>
              <dt className="text-sm text-gray-700">Total Allocated</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{formatNaira(allocated)}</dd>
            </div>
            <div>
              <dt className="text-sm text-gray-700">Spend Account Remainder</dt>
              <dd className="mt-1">
                <span className="rounded-md bg-success-soft px-2 py-0.5 text-lg font-semibold text-[#1f8a3b] tabular-nums">{formatNaira(remainder)}</span>
              </dd>
            </div>
          </dl>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p>
            Allocation Progress: <span className="font-semibold">{formatBps(allocBps)} of Salary</span>
          </p>
          {over ? <Badge tone="danger">Rules exceed salary by {formatNaira(allocated - salary)}</Badge> : <p className="text-gray-600">{formatNaira(remainder)} unallocated</p>}
        </div>
        <StackedBar striped className="mt-3 h-4" segments={segments} />
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700">
          {segments.map((s) => (
            <li key={s.label} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      </Card>

      <TableCard
        className="mt-6"
        title="All Salary Rules"
        toolbar={
          rules.length ? (
            <>
              <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} label="Search rules" />
              <Segmented
                size="sm"
                label="Filter rules"
                value={filter}
                onChange={(v) => { setFilter(v); setPage(1); }}
                options={[
                  { value: "all", label: "All" },
                  { value: "active", label: "Active" },
                  { value: "paused", label: "Paused" },
                ]}
              />
              <Button size="sm" variant="outline" loading={splitting} icon={<PlayCircle className="size-4" />} onClick={splitNow}>
                Run split now
              </Button>
            </>
          ) : null
        }
        footer={
          rules.length ? (
            <>
              <span>
                Showing {slice.length} of {shown.length} salary rules · rules run in priority order when salary lands
              </span>
              <Pagination page={page} pages={pages} onChange={setPage} />
            </>
          ) : null
        }
      >
        {rules.length === 0 ? (
          <EmptyState
            title="No split rules yet"
            description="A split rule moves a fixed amount or a percentage of your salary into a wallet or to a beneficiary every payday."
            action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>Add New Rule</Button>}
          />
        ) : slice.length === 0 ? (
          <EmptyState title="No matching rules" description="Change the filter or search to see your other rules." />
        ) : (
          <>
            <MobileList label="Split rules">
              {slice.map((r) => (
                <MobileRow
                  key={r.id}
                  leading={r.destination.type === "wallet" ? <PiggyBank className="size-5 text-brand-600" /> : <Landmark className="size-5 text-gray-600" />}
                  title={
                    <span className="flex items-center gap-2">
                      <span className="text-xs font-normal text-gray-500">#{r.priority}</span>
                      <span className="truncate">{r.name}</span>
                      {r.status === "paused" ? <Badge>Paused</Badge> : null}
                    </span>
                  }
                  subtitle={`To ${r.destinationName} · ${r.value.kind === "percentage" ? formatBps(r.value.bps) : formatNaira(r.value.amount)}`}
                  value={<span className="font-medium tabular-nums">{r.status === "active" ? formatNaira(r.amount) : "—"}</span>}
                  meta={<>Created {formatDate(r.createdAt)}</>}
                  actions={
                    <>
                      <IconBtn label={r.status === "active" ? `Pause ${r.name}` : `Resume ${r.name}`} onClick={() => toggle(r)} disabled={pending}>
                        {r.status === "active" ? <Pause className="size-4" /> : <Play className="size-4" />}
                      </IconBtn>
                      <IconBtn label={`Edit ${r.name}`} onClick={() => setEditing(r)}>
                        <Pencil className="size-4" />
                      </IconBtn>
                      <IconBtn label={`Delete ${r.name}`} onClick={() => setToDelete(r)} danger>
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
                <Th>Rule Name</Th>
                <Th>Destination</Th>
                <Th>Method</Th>
                <Th>Date Created</Th>
                <Th>Allocated This Month</Th>
                <Th className="text-right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {slice.map((r) => (
                <tr key={r.id} className="group">
                  <Td>
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-gray-500" title="Priority">#{r.priority}</span>
                      <span className="font-medium text-ink">{r.name}</span>
                      {r.status === "paused" ? <Badge>Paused</Badge> : null}
                    </span>
                  </Td>
                  <Td>
                    <span className="flex items-center gap-1.5">
                      {r.destination.type === "wallet" ? <PiggyBank className="size-4 text-brand-600" /> : <Landmark className="size-4 text-gray-600" />}
                      {r.destinationName}
                    </span>
                  </Td>
                  <Td className="tabular-nums">{r.value.kind === "percentage" ? formatBps(r.value.bps) : formatNaira(r.value.amount)}</Td>
                  <Td className="text-gray-700">{formatDate(r.createdAt)}</Td>
                  <Td className="font-medium tabular-nums">{r.status === "active" ? formatNaira(r.amount) : "—"}</Td>
                  <Td>
                    <span className="flex justify-end gap-1">
                      <IconBtn label={r.status === "active" ? `Pause ${r.name}` : `Resume ${r.name}`} onClick={() => toggle(r)} disabled={pending}>
                        {r.status === "active" ? <Pause className="size-4" /> : <Play className="size-4" />}
                      </IconBtn>
                      <IconBtn label={`Edit ${r.name}`} onClick={() => setEditing(r)}>
                        <Pencil className="size-4" />
                      </IconBtn>
                      <IconBtn label={`Delete ${r.name}`} onClick={() => setToDelete(r)} danger>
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
      </TableCard>

      <Modal
        open={!!editing}
        onClose={() => {
          setEditing(null);
          if (openNew) router.replace("/split-rules", { scroll: false });
        }}
        title={editingRule ? "Edit Split Rule" : "Create Split Rule"}
        description="Configure automatic distribution of incoming funds."
      >
        <RuleForm
          key={editingRule?.id ?? "new"}
          wallets={wallets}
          beneficiaries={beneficiaries}
          rule={editingRule}
          salary={salary}
          allocatedBpsExcludingThis={otherBps}
          initialDestination={openNew && openNew !== true ? openNew : undefined}
          submitLabel={editingRule ? "Save changes" : "Activate Split Rule"}
          onSaved={() => {
            setEditing(null);
            if (openNew) router.replace("/split-rules", { scroll: false });
            if (editingRule) toast({ tone: "success", message: "Rule updated" });
            else setCreated(true);
            router.refresh();
          }}
        />
      </Modal>
      <SuccessDialog
        open={created}
        onClose={() => setCreated(false)}
        title="Split rule activated"
        description="It will run automatically the next time your salary lands."
        actions={<Button block onClick={() => setCreated(false)}>Done</Button>}
      />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={`Delete ${toDelete?.name}?`}
        description="This rule will stop running from the next payday. Money already moved stays where it is."
        confirmLabel="Delete rule"
        destructive
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!toDelete) return;
            await deleteRule(toDelete.id);
            setRules((all) => all.filter((x) => x.id !== toDelete.id));
            toast({ tone: "success", message: "Rule deleted" });
            setToDelete(null);
          })
        }
      />
    </>
  );
}

export function IconBtn({ label, onClick, children, danger, disabled }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex size-8 items-center justify-center rounded-lg border border-gray-150 bg-surface disabled:opacity-50 ${danger ? "text-danger hover:bg-danger-soft" : "text-gray-800 hover:bg-gray-50"}`}
    >
      {children}
    </button>
  );
}
