import "server-only";

import { col, escapeRegex, type Filter, type OrderRecord, type Role, type UserRecord } from "@/lib/server/db";
import { secureId } from "@/lib/server/ids";
import { hashPassword } from "@/lib/server/password";

const users = () => col<UserRecord>("users");
const orders = () => col<OrderRecord>("orders");

export const STAFF_ROLES: Role[] = ["staff", "admin"];

export function roleOf(u: Pick<UserRecord, "role">): Role {
  return u.role ?? "customer";
}

export function findUserById(id: string) {
  return users().findOne({ id });
}

export function findUserByEmail(email: string) {
  return users().findOne({ email: email.toLowerCase() });
}

export async function createUser(input: { name: string; email: string; password: string; role?: Role }): Promise<UserRecord> {
  const user: UserRecord = {
    id: secureId(16),
    email: input.email.toLowerCase(),
    name: input.name,
    passwordHash: await hashPassword(input.password),
    createdAt: new Date().toISOString(),
    role: input.role ?? "customer",
    sessionVersion: 0,
  };
  await users().insertOne(user);
  return user;
}

export async function touchLogin(id: string) {
  await users().updateOne({ id }, { $set: { lastLoginAt: new Date().toISOString() } });
}

/** Change a password and sign the user out of every other session. */
export async function setPassword(id: string, password: string): Promise<number> {
  const u = await users().findOneAndUpdate(
    { id },
    { $set: { passwordHash: await hashPassword(password) }, $inc: { sessionVersion: 1 } },
  );
  return u?.sessionVersion ?? 0;
}

/** Signs the user out everywhere. */
export async function bumpSessionVersion(id: string) {
  await users().updateOne({ id }, { $inc: { sessionVersion: 1 } });
}

// ------------------------------------------------------------------ customers

/** Spend that counts as revenue: paid, not cancelled, net of refunds. */
function recognizedSpend(o: OrderRecord): number {
  if (o.status === "cancelled") return 0;
  if (!["paid", "partially_refunded", "refunded"].includes(o.payment.status)) return 0;
  return o.total - (o.refundedTotal ?? 0);
}

export interface CustomerRow {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  lastLoginAt?: string;
  orders: number;
  spend: number;
  lastOrderAt?: string;
}

function customerFilter(): Filter {
  return { $or: [{ role: "customer" }, { role: { $exists: false } }] };
}

export function countCustomers(range?: { from: string; to: string }) {
  const f: Filter = customerFilter();
  if (range) f.createdAt = { $gte: range.from, $lt: range.to };
  return users().count(f);
}

async function statsFor(list: UserRecord[]): Promise<Map<string, { orders: number; spend: number; lastOrderAt?: string }>> {
  const out = new Map(list.map((u) => [u.id, { orders: 0, spend: 0, lastOrderAt: undefined as string | undefined }]));
  if (!list.length) return out;
  const ids = list.map((u) => u.id);
  const found = await orders().find(
    { userId: { $in: ids } },
    { projection: { userId: 1, status: 1, payment: 1, total: 1, refundedTotal: 1, createdAt: 1 } },
  );
  for (const o of found) {
    const s = o.userId ? out.get(o.userId) : undefined;
    if (!s) continue;
    s.orders++;
    s.spend += recognizedSpend(o);
    if (!s.lastOrderAt || o.createdAt > s.lastOrderAt) s.lastOrderAt = o.createdAt;
  }
  return out;
}

export type CustomerSort = "newest" | "oldest" | "name";

export async function listCustomers(q: { q?: string; sort?: CustomerSort; page?: number; perPage?: number }) {
  const filter: Filter = customerFilter();
  if (q.q) {
    const re = { $regex: escapeRegex(q.q.trim().slice(0, 100)), $options: "i" };
    filter.$and = [{ $or: [{ name: re }, { email: re }] }];
  }
  const sort: Record<string, 1 | -1> =
    q.sort === "oldest" ? { createdAt: 1 } : q.sort === "name" ? { name: 1 } : { createdAt: -1 };
  const perPage = q.perPage ?? 20;
  const total = await users().count(filter);
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, q.page ?? 1), pageCount);
  const list = await users().find(filter, { sort, skip: (page - 1) * perPage, limit: perPage });
  const stats = await statsFor(list);
  const items: CustomerRow[] = list.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    ...stats.get(u.id)!,
  }));
  return { items, total, page, pageCount, perPage };
}

export async function getCustomer(id: string) {
  const u = await users().findOne({ id });
  if (!u) return null;
  const list = await orders().find({ userId: id }, { sort: { createdAt: -1 } });
  const spend = list.reduce((s, o) => s + recognizedSpend(o), 0);
  const paidOrders = list.filter((o) => recognizedSpend(o) > 0).length;
  return {
    user: { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, role: roleOf(u) },
    orders: list,
    stats: { orders: list.length, spend, aov: paidOrders ? Math.round(spend / paidOrders) : 0, lastOrderAt: list[0]?.createdAt },
  };
}

// ----------------------------------------------------------------------- team

export async function listTeam() {
  const list = await users().find({ role: { $in: STAFF_ROLES } }, { sort: { createdAt: 1 } });
  return list.map((u) => ({ id: u.id, name: u.name, email: u.email, role: roleOf(u), createdAt: u.createdAt, lastLoginAt: u.lastLoginAt }));
}

export class LastAdminError extends Error {
  constructor() {
    super("There must always be at least one administrator.");
  }
}

/**
 * Change a user's role. Demoting the last administrator is refused. The
 * user's sessions are invalidated so the new role applies immediately.
 */
export async function setRole(id: string, role: Role): Promise<UserRecord | null> {
  const user = await users().findOne({ id });
  if (!user) return null;
  if (roleOf(user) === "admin" && role !== "admin") {
    const admins = await users().count({ role: "admin" });
    if (admins <= 1) throw new LastAdminError();
  }
  return users().findOneAndUpdate({ id }, { $set: { role }, $inc: { sessionVersion: 1 } });
}
