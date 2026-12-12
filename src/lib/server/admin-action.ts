import "server-only";

import { headers } from "next/headers";

import { AuthError, authorize, type AdminUser, type Permission } from "./auth";
import { rateLimit } from "./rate-limit";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; message: string; errors?: Partial<Record<string, string>> };

/**
 * Wraps every admin server action: verifies the session, role and
 * permission on the server, rate-limits per admin, and turns unexpected
 * errors into a generic message (details go to the server log only).
 */
export async function adminAction<T = undefined>(
  permission: Permission,
  fn: (admin: AdminUser) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    const admin = await authorize(permission);
    const h = await headers();
    const ip = (h.get("x-forwarded-for")?.split(",")[0] || "local").trim();
    if (!rateLimit(`admin-action:${admin.id}:${ip}`, 240, 60_000).ok) {
      return { ok: false, message: "Too many changes in a short time. Wait a minute and try again." };
    }
    return await fn(admin);
  } catch (err) {
    if (err instanceof AuthError) return { ok: false, message: err.message };
    // Let Next.js handle redirect()/notFound() thrown inside actions.
    if (err && typeof err === "object" && "digest" in err && typeof (err as { digest: unknown }).digest === "string" && (err as { digest: string }).digest.startsWith("NEXT_")) throw err;
    console.error("[admin action]", err);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export const actor = (a: AdminUser) => ({ id: a.id, name: a.name });
