import "server-only";

import { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus, type PaymentStatus } from "@/lib/orders";
import { isDay } from "@/lib/tz";

import type { AdminOrderQuery } from "./data/orders";

type SP = Record<string, string | string[] | undefined>;

/** Validate order-list filters from the URL (shared by the list page and the CSV export). */
export function parseOrderQuery(sp: SP): { q: AdminOrderQuery; params: Record<string, string> } {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined))?.slice(0, 100);
  const status = one("status");
  const payment = one("payment");
  const method = one("method");
  const sort = one("sort");
  const q: AdminOrderQuery = {
    q: one("q")?.trim() || undefined,
    status: ORDER_STATUSES.includes(status as OrderStatus) ? (status as OrderStatus) : undefined,
    payment: PAYMENT_STATUSES.includes(payment as PaymentStatus) ? (payment as PaymentStatus) : undefined,
    method: method === "card" || method === "cod" ? method : undefined,
    from: isDay(one("from")) ? one("from") : undefined,
    to: isDay(one("to")) ? one("to") : undefined,
    sort: sort === "oldest" || sort === "total-desc" || sort === "total-asc" ? sort : undefined,
    page: Number(one("page")) || 1,
  };
  const params: Record<string, string> = {};
  for (const k of ["q", "status", "payment", "method", "from", "to", "sort"] as const) if (q[k]) params[k] = String(q[k]);
  return { q, params };
}

