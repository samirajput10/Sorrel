"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAdmin } from "@/lib/server/auth";
import { bumpSessionVersion, findUserByEmail, roleOf, touchLogin } from "@/lib/server/data/users";
import { dummyHash, verifyPassword } from "@/lib/server/password";
import { rateLimit } from "@/lib/server/rate-limit";
import { endSession, startSession } from "@/lib/server/session";
import { clean, validateEmail } from "@/lib/validation";

export interface AdminLoginState {
  message?: string;
  email?: string;
}

function safeAdminNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return /^\/admin(\/[A-Za-z0-9/_?=&%.-]*)?$/.test(s) && !s.startsWith("/admin/login") ? s : "/admin";
}

export async function adminLogin(_: AdminLoginState, form: FormData): Promise<AdminLoginState> {
  const email = clean(form.get("email"), 254).toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string).slice(0, 200) : "";
  if (validateEmail(email) || !password) return { message: "Enter your email and password.", email };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
  const perAccount = rateLimit(`admin-login:${ip}:${email}`, 5, 15 * 60_000);
  const perIp = rateLimit(`admin-login-ip:${ip}`, 30, 15 * 60_000);
  if (!perAccount.ok || !perIp.ok) {
    const wait = Math.ceil(Math.max(perAccount.retryAfter, perIp.retryAfter) / 60);
    return { message: `Too many sign-in attempts. Try again in ${wait} minute${wait === 1 ? "" : "s"}.`, email };
  }

  const user = await findUserByEmail(email);
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
  const role = user ? roleOf(user) : "customer";
  // Same answer for a wrong password and a non-staff account: no account discovery.
  if (!user || !ok || (role !== "admin" && role !== "staff")) {
    return { message: "Those details don't match an admin account.", email };
  }
  await startSession(user.id, user.sessionVersion ?? 0);
  await touchLogin(user.id);
  redirect(safeAdminNext(form.get("next")));
}

export async function adminLogout(): Promise<void> {
  await endSession();
  redirect("/admin/login");
}

/** Sign this admin out on every device (invalidates all their sessions). */
export async function adminLogoutEverywhere(): Promise<void> {
  const admin = await getAdmin();
  if (admin) await bumpSessionVersion(admin.id);
  await endSession();
  redirect("/admin/login");
}
