"use client";

import { useActionState, useState, useTransition } from "react";
import { Laptop, Smartphone } from "lucide-react";
import { Alert, Badge, Button, Input, Modal, Toggle } from "@/components/ui";
import { ConfirmDialog, useToast } from "@/components/feedback";
import type { FormState } from "@/lib/form";
import type { Device } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { changePassword, signOutDevice } from "../actions";

/** Figma Security section: Password row with "Change password". 2FA and devices are extra rows. */
export function SecurityPanel({ devices: initial, passwordUpdatedAt }: { devices: Device[]; passwordUpdatedAt: string }) {
  const toast = useToast();
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, { status: "idle" });
  const [devices, setDevices] = useState(initial);
  const [twoFa, setTwoFa] = useState(false);
  const [modal, setModal] = useState<"password" | "logout-all" | null>(null);
  const [busy, start] = useTransition();
  const err = state.status === "error" ? state.fieldErrors ?? {} : {};

  return (
    <div className="divide-y divide-gray-100">
      <Row title="Password" sub={`Last updated ${formatDateTime(passwordUpdatedAt)}`}>
        <Button variant="outline" size="sm" onClick={() => setModal("password")}>
          Change password
        </Button>
      </Row>
      <Row title="Two-factor authentication" sub="Ask for a code when you sign in on a new device.">
        <Toggle
          label="Two-factor authentication"
          checked={twoFa}
          onChange={(v) => {
            setTwoFa(v);
            toast({ tone: "success", message: v ? "Two-factor authentication turned on" : "Two-factor authentication turned off" });
          }}
        />
      </Row>
      <div className="pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium">Signed-in devices</p>
          <Button variant="ghost" size="sm" onClick={() => setModal("logout-all")} disabled={devices.length <= 1}>
            Log out other devices
          </Button>
        </div>
        <ul className="mt-2 space-y-3">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-gray-100 text-gray-800">
                {d.name.includes("iPhone") ? <Smartphone className="size-4" /> : <Laptop className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm">
                  {d.name} {d.current ? <Badge tone="success">This device</Badge> : null}
                </p>
                <p className="text-xs text-gray-600">
                  {d.location} · last active {formatDateTime(d.lastActive)}
                </p>
              </div>
              {!d.current ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    start(async () => {
                      await signOutDevice(d.id);
                      setDevices((all) => all.filter((x) => x.id !== d.id));
                      toast({ tone: "success", message: `Signed out ${d.name}` });
                    })
                  }
                >
                  Log out
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <Modal open={modal === "password"} onClose={() => setModal(null)} title="Change password" description="Use at least 8 characters with an uppercase letter and a number.">
        <form action={action} className="space-y-4" noValidate key={state.status === "success" ? "done" : "form"}>
          {state.status === "success" ? <Alert tone="success">Password changed. Other devices will need to sign in again.</Alert> : null}
          <Input label="Current password" name="current" type="password" autoComplete="current-password" error={err.current} />
          <Input label="New password" name="password" type="password" autoComplete="new-password" error={err.password} />
          <Input label="Confirm new password" name="confirm" type="password" autoComplete="new-password" error={err.confirm} />
          <Button type="submit" block loading={pending}>
            Update password
          </Button>
        </form>
      </Modal>
      <ConfirmDialog
        open={modal === "logout-all"}
        onClose={() => setModal(null)}
        title="Log out all other devices?"
        description="Every device except this one will need to sign in again."
        confirmLabel="Log out all"
        loading={busy}
        onConfirm={() =>
          start(async () => {
            await signOutDevice("all");
            setDevices((all) => all.filter((x) => x.current));
            setModal(null);
            toast({ tone: "success", message: "Other devices signed out" });
          })
        }
      />
    </div>
  );
}

function Row({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 first:pt-0">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-gray-600">{sub}</p>
      </div>
      {children}
    </div>
  );
}
