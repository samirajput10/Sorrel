import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { findUserById, roleOf } from "./data/users";
import type { Role } from "./db";
import { getSession } from "./session";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  role: Role;
}

/**
 * Data-access-layer entry point: the signed-in user, without secrets.
 * The session must be validly signed, unexpired, and carry the user's
 * current session version (bumped on role or password changes).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session) return null;
  const user = await findUserById(session.uid);
  if (!user || (user.sessionVersion ?? 0) !== session.v) return null;
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt, role: roleOf(user) };
});

// ----------------------------------------------------------------- admin RBAC

export type Permission =
  | "dashboard:view"
  | "analytics:view"
  | "products:edit"
  | "products:delete"
  | "categories:edit"
  | "categories:delete"
  | "orders:view"
  | "orders:edit"
  | "orders:refund"
  | "inventory:edit"
  | "customers:view"
  | "team:manage";

const STAFF: Permission[] = [
  "dashboard:view",
  "analytics:view",
  "products:edit",
  "categories:edit",
  "orders:view",
  "orders:edit",
  "inventory:edit",
  "customers:view",
];

export const PERMISSIONS: Record<Role, readonly Permission[]> = {
  customer: [],
  staff: STAFF,
  admin: [...STAFF, "products:delete", "categories:delete", "orders:refund", "team:manage"],
};

export function can(role: Role, permission: Permission): boolean {
  return PERMISSIONS[role].includes(permission);
}

/** Hours since sign-in after which the admin area asks for the password again. */
export const ADMIN_SESSION_HOURS = Math.max(1, Number(process.env.ADMIN_SESSION_HOURS) || 12);

export interface AdminUser extends CurrentUser {
  permissions: readonly Permission[];
}

export const getAdmin = cache(async (): Promise<AdminUser | null> => {
  const session = await getSession();
  if (!session) return null;
  if (Date.now() / 1000 - session.iat > ADMIN_SESSION_HOURS * 3600) return null;
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "staff")) return null;
  return { ...user, permissions: PERMISSIONS[user.role] };
});

/** For pages and layouts: send anyone without access to the admin sign-in. */
export async function requireAdmin(permission?: Permission, from = "/admin"): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) redirect(`/admin/login?next=${encodeURIComponent(from)}`);
  if (permission && !can(admin.role, permission)) redirect("/admin?denied=1");
  return admin;
}

export class AuthError extends Error {
  constructor(message = "You don't have permission to do that.") {
    super(message);
  }
}

/** For server actions and route handlers: throws AuthError instead of redirecting. */
export async function authorize(permission: Permission): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) throw new AuthError("Your admin session has expired. Sign in again.");
  if (!can(admin.role, permission)) throw new AuthError();
  return admin;
}
