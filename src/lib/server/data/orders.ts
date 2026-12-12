import "server-only";

import { variantKey } from "@/lib/catalog/helpers";
import { canTransition, STATUS_LABEL } from "@/lib/orders";
import {
  col,
  escapeRegex,
  type Filter,
  type OrderEvent,
  type OrderRecord,
  type OrderRefund,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type Update,
} from "@/lib/server/db";
import { secureId } from "@/lib/server/ids";
import { addDays, startOfDay } from "@/lib/tz";

import { changeStock } from "./inventory";
import { normalizeOrder, searchText } from "./order-model";

const orders = () => col<OrderRecord>("orders");

export interface Actor {
  id: string;
  name: string;
}

export type OrderResult = { ok: true; order: OrderRecord } | { ok: false; message: string };

const fail = (message: string): OrderResult => ({ ok: false, message });

function event(e: Omit<OrderEvent, "at">, at = new Date().toISOString()): OrderEvent {
  return { at, ...e };
}

// ---------------------------------------------------------------- reading

export async function insertOrder(order: OrderRecord) {
  await orders().insertOne({ ...order, search: searchText(order), rev: 0 });
}

export async function findOrder(id: string): Promise<OrderRecord | null> {
  const o = await orders().findOne({ id });
  return o ? normalizeOrder(o) : null;
}

export async function listOrdersByUser(userId: string, limit = 50): Promise<OrderRecord[]> {
  const list = await orders().find({ userId }, { sort: { createdAt: -1 }, limit });
  return list.map(normalizeOrder);
}

export interface AdminOrderQuery {
  q?: string;
  status?: OrderStatus;
  payment?: PaymentStatus;
  method?: PaymentMethod;
  /** Inclusive calendar days (YYYY-MM-DD) in the store time zone. */
  from?: string;
  to?: string;
  sort?: "newest" | "oldest" | "total-desc" | "total-asc";
  page?: number;
  perPage?: number;
}

export function orderFilter(q: AdminOrderQuery, tz: string): Filter {
  const f: Filter = {};
  if (q.q) f.search = { $regex: escapeRegex(q.q.trim().toLowerCase().slice(0, 100)) };
  if (q.status) f.status = q.status;
  if (q.payment) f["payment.status"] = q.payment;
  if (q.method) f["payment.method"] = q.method;
  if (q.from || q.to) {
    const range: Record<string, string> = {};
    if (q.from) range.$gte = new Date(startOfDay(q.from, tz)).toISOString();
    if (q.to) range.$lt = new Date(startOfDay(addDays(q.to, 1), tz)).toISOString();
    f.createdAt = range;
  }
  return f;
}

export async function adminListOrders(q: AdminOrderQuery, tz: string) {
  const filter = orderFilter(q, tz);
  const sort: Record<string, 1 | -1> =
    q.sort === "oldest" ? { createdAt: 1 } : q.sort === "total-desc" ? { total: -1 } : q.sort === "total-asc" ? { total: 1 } : { createdAt: -1 };
  const perPage = q.perPage ?? 20;
  const total = await orders().count(filter);
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, q.page ?? 1), pageCount);
  const items = (await orders().find(filter, { sort, skip: (page - 1) * perPage, limit: perPage })).map(normalizeOrder);
  return { items, total, page, pageCount, perPage };
}

/** All orders matching a filter (for CSV export), newest first. */
export async function exportOrders(q: AdminOrderQuery, tz: string, limit = 20_000) {
  return (await orders().find(orderFilter(q, tz), { sort: { createdAt: -1 }, limit })).map(normalizeOrder);
}

export async function countOrdersByStatus(): Promise<Record<OrderStatus, number>> {
  const statuses: OrderStatus[] = ["pending", "processing", "shipped", "delivered", "cancelled"];
  const counts = await Promise.all(statuses.map((s) => orders().count({ status: s })));
  return Object.fromEntries(statuses.map((s, i) => [s, counts[i]])) as Record<OrderStatus, number>;
}

export function recentOrders(limit = 6) {
  return orders()
    .find({}, { sort: { createdAt: -1 }, limit })
    .then((l) => l.map(normalizeOrder));
}

// ---------------------------------------------------------------- writing

/**
 * Apply an update only if nobody else changed the order since it was read.
 * Every admin write goes through here, so two people clicking at once can
 * never refund twice or skip a status.
 */
async function commit(current: OrderRecord, update: Update): Promise<OrderRecord | null> {
  const now = new Date().toISOString();
  const u: Update = {
    ...update,
    $set: { ...update.$set, updatedAt: now },
    $inc: { ...update.$inc, rev: 1 },
  };
  const filter: Filter = { id: current.id, rev: current.rev ?? null };
  if (current.rev === undefined || current.rev === 0) {
    // Orders written before `rev` existed have no field; match either.
    delete filter.rev;
    filter.$or = [{ rev: 0 }, { rev: { $exists: false } }];
  }
  const updated = await orders().findOneAndUpdate(filter, u);
  return updated ? normalizeOrder(updated) : null;
}

const CONFLICT = "This order was updated by someone else. Reload the page and try again.";

/** Put units back into stock for the given item indexes. Returns the $inc to record them. */
async function restock(order: OrderRecord, lines: { index: number; qty: number }[], reason: "cancellation" | "refund", actor: Actor) {
  const inc: Record<string, number> = {};
  for (const { index, qty } of lines) {
    const item = order.items[index];
    if (!item || qty <= 0) continue;
    await changeStock(item.productId, variantKey(item.colorId, item.sizeId), qty, {
      reason,
      by: actor.name,
      orderId: order.id,
      orderNumber: order.number,
    }).catch(() => null); // The product may have been deleted since.
    inc[`items.${index}.restocked`] = qty;
  }
  return inc;
}

export async function updateOrderStatus(id: string, to: OrderStatus, actor: Actor, note?: string): Promise<OrderResult> {
  if (to === "cancelled") return cancelOrder(id, actor, note || "Cancelled by staff", true);
  const order = await findOrder(id);
  if (!order) return fail("Order not found.");
  if (!canTransition(order.status, to)) {
    return fail(`An order that is ${STATUS_LABEL[order.status].toLowerCase()} can't be marked ${STATUS_LABEL[to].toLowerCase()}.`);
  }
  const now = new Date().toISOString();
  const history: OrderEvent[] = [event({ type: "status", from: order.status, to, note: note || undefined, by: actor.name }, now)];
  const set: Record<string, unknown> = { status: to };
  // Pay-on-delivery is collected by the courier: delivery means the money is in.
  if (to === "delivered" && order.payment.method === "cod" && order.payment.status === "unpaid") {
    set["payment.status"] = "paid";
    set["payment.paidAt"] = now;
    history.push(event({ type: "payment", from: "unpaid", to: "paid", note: "Collected on delivery", by: actor.name }, now));
  }
  set.history = [...(order.history ?? []), ...history];
  const updated = await commit(order, { $set: set });
  return updated ? { ok: true, order: updated } : fail(CONFLICT);
}

export async function cancelOrder(id: string, actor: Actor, reason: string, restockItems: boolean): Promise<OrderResult> {
  const order = await findOrder(id);
  if (!order) return fail("Order not found.");
  if (!canTransition(order.status, "cancelled")) {
    return fail(order.status === "cancelled" ? "This order is already cancelled." : "Shipped orders can't be cancelled. Issue a refund instead.");
  }
  const now = new Date().toISOString();
  const set: Record<string, unknown> = { status: "cancelled" };
  const history = [...(order.history ?? []), event({ type: "status", from: order.status, to: "cancelled", note: reason, by: actor.name }, now)];
  const refunds = [...(order.refunds ?? [])];
  const outstanding = order.total - (order.refundedTotal ?? 0);
  if (order.payment.status === "unpaid") {
    set["payment.status"] = "voided";
    history.push(event({ type: "payment", from: "unpaid", to: "voided", note: "Nothing to collect", by: actor.name }, now));
  } else if (["paid", "partially_refunded"].includes(order.payment.status) && outstanding > 0) {
    refunds.push({ id: secureId(10), amount: outstanding, reason: `Order cancelled: ${reason}`, at: now, by: actor.name, restocked: restockItems });
    set["payment.status"] = "refunded";
    set.refundedTotal = order.total;
    history.push(
      event({ type: "refund", note: `Refunded $${(outstanding / 100).toFixed(2)} to the original payment method`, by: actor.name }, now),
      event({ type: "payment", from: order.payment.status, to: "refunded", by: actor.name }, now),
    );
  }
  set.refunds = refunds;
  set.history = history;
  if (restockItems) set.stockRestored = true;

  // Claim the cancellation first; only the winner restocks.
  const updated = await commit(order, { $set: set });
  if (!updated) return fail(CONFLICT);
  if (restockItems && !order.stockRestored) {
    const lines = order.items.map((it, index) => ({ index, qty: it.quantity - (it.restocked ?? 0) }));
    const inc = await restock(order, lines, "cancellation", actor);
    if (Object.keys(inc).length) await orders().updateOne({ id }, { $inc: inc });
  }
  return { ok: true, order: (await findOrder(id))! };
}

export async function markOrderPaid(id: string, actor: Actor): Promise<OrderResult> {
  const order = await findOrder(id);
  if (!order) return fail("Order not found.");
  if (order.status === "cancelled") return fail("Cancelled orders can't be marked as paid.");
  if (order.payment.status !== "unpaid") return fail("This order is already paid.");
  const now = new Date().toISOString();
  const updated = await commit(order, {
    $set: {
      "payment.status": "paid",
      "payment.paidAt": now,
      history: [...(order.history ?? []), event({ type: "payment", from: "unpaid", to: "paid", note: "Payment received", by: actor.name }, now)],
    },
  });
  return updated ? { ok: true, order: updated } : fail(CONFLICT);
}

export interface RefundInput {
  /** Cents. */
  amount: number;
  reason: string;
  /** Units to put back into stock, per item index. */
  restock: { index: number; qty: number }[];
}

export async function refundOrder(id: string, input: RefundInput, actor: Actor): Promise<OrderResult> {
  const order = await findOrder(id);
  if (!order) return fail("Order not found.");
  if (order.status === "cancelled") return fail("Cancelled orders are refunded automatically.");
  if (!["paid", "partially_refunded"].includes(order.payment.status)) {
    return fail(order.payment.status === "refunded" ? "This order has already been fully refunded." : "Only paid orders can be refunded.");
  }
  const refundable = order.total - (order.refundedTotal ?? 0);
  if (!Number.isInteger(input.amount) || input.amount <= 0) return fail("Enter a refund amount greater than zero.");
  if (input.amount > refundable) return fail(`You can refund at most ${(refundable / 100).toFixed(2)}.`);
  for (const l of input.restock) {
    const item = order.items[l.index];
    if (!item || !Number.isInteger(l.qty) || l.qty < 0) return fail("Invalid restock quantities.");
    if (l.qty > item.quantity - (item.restocked ?? 0)) return fail(`You can restock at most ${item.quantity - (item.restocked ?? 0)} × ${item.name}.`);
  }
  const lines = input.restock.filter((l) => l.qty > 0);
  const now = new Date().toISOString();
  const refundedTotal = (order.refundedTotal ?? 0) + input.amount;
  const status: PaymentStatus = refundedTotal >= order.total ? "refunded" : "partially_refunded";
  const refund: OrderRefund = { id: secureId(10), amount: input.amount, reason: input.reason, at: now, by: actor.name, restocked: lines.length > 0 };
  const history = [
    ...(order.history ?? []),
    event({ type: "refund", note: `Refunded $${(input.amount / 100).toFixed(2)}: ${input.reason}`, by: actor.name }, now),
  ];
  if (status !== order.payment.status) {
    history.push(event({ type: "payment", from: order.payment.status, to: status, by: actor.name }, now));
  }
  // Record the refund atomically; only then move stock.
  const updated = await commit(order, {
    $set: { refunds: [...(order.refunds ?? []), refund], refundedTotal, "payment.status": status, history },
  });
  if (!updated) return fail(CONFLICT);
  if (lines.length) {
    const inc = await restock(order, lines, "refund", actor);
    if (Object.keys(inc).length) await orders().updateOne({ id }, { $inc: inc });
  }
  return { ok: true, order: (await findOrder(id))! };
}

export async function addOrderNote(id: string, note: string, actor: Actor): Promise<OrderResult> {
  const order = await findOrder(id);
  if (!order) return fail("Order not found.");
  const updated = await commit(order, { $set: { history: [...(order.history ?? []), event({ type: "note", note, by: actor.name })] } });
  return updated ? { ok: true, order: updated } : fail(CONFLICT);
}

export async function setOrderTracking(id: string, carrier: string, number: string, actor: Actor): Promise<OrderResult> {
  const order = await findOrder(id);
  if (!order) return fail("Order not found.");
  if (order.status === "cancelled") return fail("Cancelled orders can't have tracking.");
  const updated = await commit(order, {
    $set: {
      tracking: { carrier, number },
      history: [...(order.history ?? []), event({ type: "tracking", note: `${carrier} ${number}`, by: actor.name })],
    },
  });
  return updated ? { ok: true, order: updated } : fail(CONFLICT);
}
