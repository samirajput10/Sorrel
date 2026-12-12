"use client";

import { KeyRound, UserPlus } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import { addTeamMemberAction, changeRoleAction, resetTeamPasswordAction } from "@/actions/admin/team";
import { Button } from "@/components/ui/button";
import { controlClass, Field } from "@/components/ui/field";
import { toast } from "@/lib/client/toast";

import { confirmAction, Modal } from "./confirm";
import { Pill, td, th } from "./ui";

export interface TeamRow {
  id: string;
  name: string;
  email: string;
  role: "staff" | "admin";
  createdAt: string;
  lastLogin: string;
  self: boolean;
}

const ROLE_HELP = {
  staff: "Orders, products, categories, inventory, customers and reports. Cannot delete products or categories, issue refunds or manage the team.",
  admin: "Everything, including deleting, refunds and managing the team.",
};

export function TeamManager({ rows }: { rows: TeamRow[] }) {
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<TeamRow | null>(null);
  const [pending, start] = useTransition();

  const change = async (r: TeamRow, role: "staff" | "admin" | "customer") => {
    const ok = await confirmAction({
      title: role === "customer" ? `Remove ${r.name}'s admin access?` : `Make ${r.name} ${role === "admin" ? "an administrator" : "staff"}?`,
      body:
        role === "customer"
          ? "They are signed out immediately and keep only their customer account."
          : `${ROLE_HELP[role]} They are signed out and must sign in again for the change to apply.`,
      confirmLabel: role === "customer" ? "Remove access" : "Change role",
      tone: role === "customer" ? "danger" : "default",
    });
    if (!ok) return;
    start(async () => {
      const res = await changeRoleAction(r.id, role);
      toast(res.message ?? "Saved", { tone: res.ok ? "success" : "error" });
    });
  };

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setAdding(true)}>
          <UserPlus className="h-4 w-4" aria-hidden="true" /> Add team member
        </Button>
      </div>
      <div className={`overflow-x-auto rounded-lg border border-line bg-white ${pending ? "opacity-60" : ""}`}>
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Role</th>
              <th className={th}>Last sign-in</th>
              <th className={`${th} text-right`}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>
                  <span className="font-medium">{r.name}</span>
                  {r.self && <span className="text-muted"> (you)</span>}
                  <span className="block text-xs text-muted">{r.email}</span>
                </td>
                <td className={td}>
                  {r.self ? (
                    <Pill className={r.role === "admin" ? "bg-ink text-paper" : "bg-stone text-ink-2"}>{r.role === "admin" ? "Administrator" : "Staff"}</Pill>
                  ) : (
                    <select
                      aria-label={`Role for ${r.name}`}
                      value={r.role}
                      disabled={pending}
                      onChange={(e) => change(r, e.target.value as "staff" | "admin")}
                      className="h-9 rounded-md border border-line-strong bg-white px-2 text-sm"
                    >
                      <option value="staff">Staff</option>
                      <option value="admin">Administrator</option>
                    </select>
                  )}
                </td>
                <td className={`${td} text-ink-2`}>{r.lastLogin}</td>
                <td className={`${td} text-right`}>
                  {!r.self && (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => setResetting(r)} disabled={pending}>
                        <KeyRound className="h-4 w-4" aria-hidden="true" /> Reset password
                      </Button>
                      <Button size="sm" variant="outline" className="text-danger hover:border-danger" onClick={() => change(r, "customer")} disabled={pending}>
                        Remove access
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-white p-4">
          <dt className="font-medium">Staff</dt>
          <dd className="mt-1 text-muted">{ROLE_HELP.staff}</dd>
        </div>
        <div className="rounded-lg border border-line bg-white p-4">
          <dt className="font-medium">Administrator</dt>
          <dd className="mt-1 text-muted">{ROLE_HELP.admin}</dd>
        </div>
      </dl>
      {adding && <AddDialog onClose={() => setAdding(false)} />}
      {resetting && <ResetDialog key={resetting.id} member={resetting} onClose={() => setResetting(null)} />}
    </>
  );
}

function useOpen() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return ref;
}

function AddDialog({ onClose }: { onClose: () => void }) {
  const ref = useOpen();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [form, setForm] = useState({ email: "", name: "", role: "staff", password: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await addTeamMemberAction(form);
      toast(res.message ?? "Saved", { tone: res.ok ? "success" : "error" });
      if (res.ok) onClose();
      else setErrors(res.errors ?? {});
    });
  };

  return (
    <Modal dialogRef={ref} title="Add team member" onCancel={onClose} wide>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <p className="text-sm text-muted">If the email already has an account, it is given access and keeps its password. Otherwise a new account is created.</p>
        <Field id="tm-email" label="Email" error={errors.email}>
          <input id="tm-email" type="email" autoComplete="off" value={form.email} onChange={set("email")} aria-invalid={errors.email ? true : undefined} className={controlClass(!!errors.email, "h-11")} />
        </Field>
        <Field id="tm-role" label="Role" error={errors.role} hint={ROLE_HELP[form.role as "staff" | "admin"]}>
          <select id="tm-role" value={form.role} onChange={set("role")} className={controlClass(false, "h-11")}>
            <option value="staff">Staff</option>
            <option value="admin">Administrator</option>
          </select>
        </Field>
        <fieldset className="space-y-4 rounded-md border border-line p-4">
          <legend className="px-1 text-xs text-muted">For new accounts only</legend>
          <Field id="tm-name" label="Name" error={errors.name}>
            <input id="tm-name" value={form.name} maxLength={80} onChange={set("name")} aria-invalid={errors.name ? true : undefined} className={controlClass(!!errors.name, "h-11")} />
          </Field>
          <Field id="tm-pass" label="Starting password" error={errors.password} hint="At least 12 characters with a letter and a number.">
            <input
              id="tm-pass"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={set("password")}
              aria-invalid={errors.password ? true : undefined}
              className={controlClass(!!errors.password, "h-11")}
            />
          </Field>
        </fieldset>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Add team member"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetDialog({ member, onClose }: { member: TeamRow; onClose: () => void }) {
  const ref = useOpen();
  const [pending, start] = useTransition();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await resetTeamPasswordAction(member.id, password);
      toast(res.message ?? "Saved", { tone: res.ok ? "success" : "error" });
      if (res.ok) onClose();
      else setError(res.errors?.password ?? res.message);
    });
  };

  return (
    <Modal dialogRef={ref} title={`Reset password for ${member.name}`} onCancel={onClose}>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <p className="text-sm text-muted">They are signed out everywhere and must sign in with the new password.</p>
        <Field id="rp-pass" label="New password" error={error} hint="At least 12 characters with a letter and a number.">
          <input id="rp-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={controlClass(!!error, "h-11")} />
        </Field>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || !password}>
            {pending ? "Saving…" : "Reset password"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
