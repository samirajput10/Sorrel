"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { createUser, findUserByEmail, touchLogin } from "@/lib/server/data/users";
import { DuplicateError } from "@/lib/server/db";
import { dummyHash, verifyPassword } from "@/lib/server/password";
import { rateLimit } from "@/lib/server/rate-limit";
import { endSession, startSession } from "@/lib/server/session";
import { clean, validateEmail, validateName, validatePassword, type FieldErrors } from "@/lib/validation";

export interface AuthState {
  message?: string;
  errors?: FieldErrors<"name" | "email" | "password">;
  values?: { name?: string; email?: string };
}

/** Only allow same-site relative redirects such as /account or /checkout. */
function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/account";
}

async function clientKey(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}

export async function login(_: AuthState, form: FormData): Promise<AuthState> {
  const email = clean(form.get("email"), 254).toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const errors: AuthState["errors"] = {};
  const emailErr = validateEmail(email);
  if (emailErr) errors.email = emailErr;
  if (!password) errors.password = "Enter your password.";
  if (Object.keys(errors).length) return { errors, values: { email } };

  const limit = rateLimit(`login:${await clientKey()}:${email}`, 8, 15 * 60_000);
  if (!limit.ok) {
    return { message: `Too many sign-in attempts. Try again in ${Math.ceil(limit.retryAfter / 60)} minutes.`, values: { email } };
  }

  const user = await findUserByEmail(email);
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !ok) return { message: "That email and password combination is incorrect.", values: { email } };

  await startSession(user.id, user.sessionVersion ?? 0);
  await touchLogin(user.id);
  redirect(safeNext(form.get("next")));
}

export async function register(_: AuthState, form: FormData): Promise<AuthState> {
  const name = clean(form.get("name"), 80);
  const email = clean(form.get("email"), 254).toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const errors: AuthState["errors"] = {};
  const nameErr = validateName(name);
  const emailErr = validateEmail(email);
  const pwErr = validatePassword(password);
  if (nameErr) errors.name = nameErr;
  if (emailErr) errors.email = emailErr;
  if (pwErr) errors.password = pwErr;
  if (Object.keys(errors).length) return { errors, values: { name, email } };

  const limit = rateLimit(`register:${await clientKey()}`, 10, 60 * 60_000);
  if (!limit.ok) return { message: "Too many accounts created from this network. Please try later.", values: { name, email } };

  let id: string;
  try {
    id = (await createUser({ name, email, password, role: "customer" })).id;
  } catch (err) {
    if (err instanceof DuplicateError) {
      return { errors: { email: "An account with this email already exists. Try signing in." }, values: { name, email } };
    }
    throw err;
  }
  await startSession(id);
  redirect(safeNext(form.get("next")));
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/");
}
