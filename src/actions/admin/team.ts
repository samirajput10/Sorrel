"use server";

import { refresh } from "next/cache";

import { adminAction, type ActionResult } from "@/lib/server/admin-action";
import type { Role } from "@/lib/server/db";
import { DuplicateError } from "@/lib/server/db";
import { createUser, findUserByEmail, findUserById, LastAdminError, roleOf, setPassword, setRole } from "@/lib/server/data/users";
import { validateEmail, validateName, validatePassword } from "@/lib/validation";

const ROLES: Role[] = ["staff", "admin"];
const UID = /^[A-Za-z0-9_-]{4,64}$/;

function adminPassword(v: string) {
  if (v.length < 12) return "Use at least 12 characters for staff accounts.";
  return validatePassword(v);
}

/**
 * Give someone access to the admin. An existing account (for example a
 * customer account) is promoted; otherwise a new account is created with
 * the password you set, which they should change after signing in.
 */
export async function addTeamMemberAction(raw: { email?: unknown; name?: unknown; role?: unknown; password?: unknown }): Promise<ActionResult> {
  return adminAction("team:manage", async () => {
    const email = String(raw?.email ?? "").trim().toLowerCase().slice(0, 254);
    const name = String(raw?.name ?? "").replace(/\s+/g, " ").trim();
    const role = ROLES.includes(raw?.role as Role) ? (raw.role as Role) : null;
    const password = String(raw?.password ?? "");
    const errors: Record<string, string> = {};
    const e = validateEmail(email);
    if (e) errors.email = e;
    if (!role) errors.role = "Choose a role.";
    if (Object.keys(errors).length) return { ok: false, message: "Please fix the highlighted fields.", errors };

    const existing = await findUserByEmail(email);
    if (existing) {
      if (roleOf(existing) === role) return { ok: false, message: `${existing.name} is already ${role === "admin" ? "an administrator" : "on the staff"}.` };
      try {
        await setRole(existing.id, role!);
      } catch (err) {
        if (err instanceof LastAdminError) return { ok: false, message: err.message };
        throw err;
      }
      refresh();
      return { ok: true, message: `${existing.name} now has ${role} access. Their existing password still works.` };
    }

    const n = validateName(name);
    if (n) errors.name = n;
    const p = adminPassword(password);
    if (p) errors.password = p;
    if (Object.keys(errors).length) return { ok: false, message: "No account uses that email, so enter a name and a starting password.", errors };
    try {
      await createUser({ name: name.slice(0, 80), email, password, role: role! });
    } catch (err) {
      if (err instanceof DuplicateError) return { ok: false, message: "An account with that email already exists.", errors: { email: "Already registered." } };
      throw err;
    }
    refresh();
    return { ok: true, message: `Created a ${role} account for ${name}. Share the password with them securely.` };
  });
}

export async function changeRoleAction(id: string, role: string): Promise<ActionResult> {
  return adminAction("team:manage", async (admin) => {
    if (typeof id !== "string" || !UID.test(id)) return { ok: false, message: "Invalid user." };
    if (role !== "staff" && role !== "admin" && role !== "customer") return { ok: false, message: "Invalid role." };
    if (id === admin.id) return { ok: false, message: "You can't change your own role. Ask another administrator." };
    const user = await findUserById(id);
    if (!user) return { ok: false, message: "This account no longer exists." };
    try {
      await setRole(id, role);
    } catch (err) {
      if (err instanceof LastAdminError) return { ok: false, message: err.message };
      throw err;
    }
    refresh();
    return {
      ok: true,
      message: role === "customer" ? `${user.name} no longer has admin access and has been signed out.` : `${user.name} is now ${role === "admin" ? "an administrator" : "staff"}.`,
    };
  });
}

export async function resetTeamPasswordAction(id: string, password: string): Promise<ActionResult> {
  return adminAction("team:manage", async (admin) => {
    if (typeof id !== "string" || !UID.test(id)) return { ok: false, message: "Invalid user." };
    if (id === admin.id) return { ok: false, message: "Change your own password from your account page." };
    const user = await findUserById(id);
    if (!user || roleOf(user) === "customer") return { ok: false, message: "This team member no longer exists." };
    const p = adminPassword(String(password ?? ""));
    if (p) return { ok: false, message: p, errors: { password: p } };
    await setPassword(id, String(password));
    refresh();
    return { ok: true, message: `Password reset. ${user.name} has been signed out everywhere.` };
  });
}
