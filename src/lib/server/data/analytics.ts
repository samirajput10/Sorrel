import "server-only";

import { col, type Filter, type OrderRecord, type ProductRecord } from "@/lib/server/db";
import { dayKey, eachDay, eachMonth, monthKey, type Period } from "@/lib/tz";

import { normalizeOrder } from "./order-model";

/*
 * Revenue recognition
 * -------------------
 * An order counts as a sale when it is not cancelled and its payment has been
 * received (paid, partially refunded or refunded). It is dated by when the
 * money came in (`payment.paidAt`): card orders when they are placed, pay-on-
 * delivery orders when they are delivered or marked paid. Unpaid and voided
 * orders never count, and cancelled orders are excluded entirely.
 *
 *   Gross sales  = item subtotal of recognised orders (before discounts)
 *   Discounts    = promo discounts on those orders
 *   Refunds      = refunds issued in the period on non-cancelled orders
 *                  (dated by the refund, so a refund in March reduces March)
 *   Net sales    = gross sales − discounts − refunds
 *   Shipping     = shipping charged on recognised orders
 *   Net revenue  = net sales + shipping
 *   AOV          = (gross − discounts + shipping) ÷ recognised orders
 *
 * All day and month buckets use the store time zone.
 */
export const RECOGNIZED_PAYMENT = ["paid", "partially_refunded", "refunded"] as const;

const orders = () => col<OrderRecord>("orders");

const FIELDS = {
  id: 1, number: 1, createdAt: 1, status: 1, payment: 1, items: 1, subtotal: 1, discount: 1, shipping: 1, total: 1, refunds: 1, refundedTotal: 1,
} as const;

export interface Totals {
  gross: number;
  discounts: number;
  refunds: number;
  net: number;
  shipping: number;
  revenue: number;
  orders: number;
  units: number;
  aov: number;
}

export function emptyTotals(): Totals {
  return { gross: 0, discounts: 0, refunds: 0, net: 0, shipping: 0, revenue: 0, orders: 0, units: 0, aov: 0 };
}

function finish(t: Totals): Totals {
  t.net = t.gross - t.discounts - t.refunds;
  t.revenue = t.net + t.shipping;
  t.aov = t.orders ? Math.round((t.gross - t.discounts + t.shipping) / t.orders) : 0;
  return t;
}

function addSale(t: Totals, o: OrderRecord) {
  t.gross += o.subtotal;
  t.discounts += o.discount;
  t.shipping += o.shipping;
  t.orders += 1;
  t.units += o.items.reduce((s, i) => s + i.quantity, 0);
}

/** Orders whose payment was received in [from, to). */
export async function recognizedOrders(from: string, to: string): Promise<OrderRecord[]> {
  const f: Filter = {
    status: { $ne: "cancelled" },
    "payment.status": { $in: [...RECOGNIZED_PAYMENT] },
    "payment.paidAt": { $gte: from, $lt: to },
  };
  return (await orders().find(f, { projection: FIELDS })).map(normalizeOrder);
}

/** Refunds dated in [from, to) on orders that were not cancelled. */
export async function refundsIn(from: string, to: string): Promise<{ at: string; amount: number; order: OrderRecord }[]> {
  const list = await orders().find({ status: { $ne: "cancelled" }, "refunds.at": { $gte: from, $lt: to } }, { projection: FIELDS });
  const out: { at: string; amount: number; order: OrderRecord }[] = [];
  for (const o of list) for (const r of o.refunds ?? []) if (r.at >= from && r.at < to) out.push({ at: r.at, amount: r.amount, order: o });
  return out;
}

export async function totalsFor(p: Pick<Period, "from" | "to">): Promise<Totals> {
  const [sales, refunds] = await Promise.all([recognizedOrders(p.from, p.to), refundsIn(p.from, p.to)]);
  const t = emptyTotals();
  for (const o of sales) addSale(t, o);
  for (const r of refunds) t.refunds += r.amount;
  return finish(t);
}

export interface SeriesPoint extends Totals {
  key: string;
}

/** Totals per day (or per month) across a period, including empty buckets. */
export async function series(p: Period, tz: string, unit: "day" | "month"): Promise<SeriesPoint[]> {
  const [sales, refunds] = await Promise.all([recognizedOrders(p.from, p.to), refundsIn(p.from, p.to)]);
  const keyOf = unit === "day" ? (iso: string) => dayKey(iso, tz) : (iso: string) => monthKey(iso, tz);
  const keys = unit === "day" ? eachDay(p.fromDay, p.toDay) : eachMonth(p.fromDay.slice(0, 7), p.toDay.slice(0, 7));
  const buckets = new Map(keys.map((k) => [k, emptyTotals()]));
  for (const o of sales) {
    const b = buckets.get(keyOf(o.payment.paidAt!));
    if (b) addSale(b, o);
  }
  for (const r of refunds) {
    const b = buckets.get(keyOf(r.at));
    if (b) b.refunds += r.amount;
  }
  return keys.map((key) => ({ key, ...finish(buckets.get(key)!) }));
}

/** Net revenue per calendar year, from the first sale to now. */
export async function yearly(tz: string, now: number): Promise<SeriesPoint[]> {
  const first = await orders().findOne(
    { status: { $ne: "cancelled" }, "payment.status": { $in: [...RECOGNIZED_PAYMENT] }, "payment.paidAt": { $exists: true } },
    { sort: { "payment.paidAt": 1 }, projection: { payment: 1 } },
  );
  const thisYear = Number(dayKey(now, tz).slice(0, 4));
  const firstYear = first?.payment.paidAt ? Number(dayKey(first.payment.paidAt, tz).slice(0, 4)) : thisYear;
  const from = new Date(Date.UTC(Math.max(firstYear, thisYear - 9), 0, 1) - 14 * 3600_000).toISOString();
  const [sales, refunds] = await Promise.all([recognizedOrders(from, new Date(now + 86_400_000).toISOString()), refundsIn(from, new Date(now + 86_400_000).toISOString())]);
  const buckets = new Map<string, Totals>();
  for (let y = Math.max(firstYear, thisYear - 9); y <= thisYear; y++) buckets.set(String(y), emptyTotals());
  for (const o of sales) {
    const b = buckets.get(dayKey(o.payment.paidAt!, tz).slice(0, 4));
    if (b) addSale(b, o);
  }
  for (const r of refunds) {
    const b = buckets.get(dayKey(r.at, tz).slice(0, 4));
    if (b) b.refunds += r.amount;
  }
  return [...buckets].map(([key, t]) => ({ key, ...finish(t) }));
}

export interface ProductSales {
  productId: string;
  name: string;
  sku?: string;
  image?: string;
  units: number;
  /** Item revenue before order-level discounts. */
  sales: number;
}

export async function bestSellers(p: Pick<Period, "from" | "to">, limit = 10): Promise<ProductSales[]> {
  const sales = await recognizedOrders(p.from, p.to);
  const map = new Map<string, ProductSales>();
  for (const o of sales) {
    for (const i of o.items) {
      const row = map.get(i.productId) ?? { productId: i.productId, name: i.name, sku: i.sku, image: i.image, units: 0, sales: 0 };
      row.units += i.quantity;
      row.sales += i.unitPrice * i.quantity;
      map.set(i.productId, row);
    }
  }
  return [...map.values()].sort((a, b) => b.units - a.units || b.sales - a.sales).slice(0, limit);
}

/** Gross item sales by category (item category at the time of sale). */
export async function salesByCategory(p: Pick<Period, "from" | "to">): Promise<{ category: string; name: string; sales: number; units: number }[]> {
  const sales = await recognizedOrders(p.from, p.to);
  const needsLookup = sales.some((o) => o.items.some((i) => !i.category));
  const productCat = new Map<string, string>();
  if (needsLookup) {
    for (const pr of await col<ProductRecord>("products").find({}, { projection: { id: 1, category: 1 } })) productCat.set(pr.id, pr.category);
  }
  const cats = await col<{ slug: string; name: string }>("categories").find({}, { projection: { slug: 1, name: 1 } });
  const names = new Map(cats.map((c) => [c.slug, c.name]));
  const map = new Map<string, { sales: number; units: number }>();
  for (const o of sales) {
    for (const i of o.items) {
      const cat = i.category ?? productCat.get(i.productId) ?? "uncategorised";
      const row = map.get(cat) ?? { sales: 0, units: 0 };
      row.sales += i.unitPrice * i.quantity;
      row.units += i.quantity;
      map.set(cat, row);
    }
  }
  return [...map]
    .map(([category, v]) => ({ category, name: names.get(category) ?? (category === "uncategorised" ? "Uncategorised" : category), ...v }))
    .sort((a, b) => b.sales - a.sales);
}

/** Orders placed in the period, by current status, plus payment state. */
export async function orderStats(p: Pick<Period, "from" | "to">) {
  const list = await orders().find({ createdAt: { $gte: p.from, $lt: p.to } }, { projection: { status: 1, payment: 1, total: 1 } });
  const byStatus = { pending: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0 };
  let awaitingCount = 0;
  let awaitingAmount = 0;
  for (const o of list) {
    const n = normalizeOrder(o as OrderRecord);
    byStatus[n.status]++;
    if (n.status !== "cancelled" && n.payment.status === "unpaid") {
      awaitingCount++;
      awaitingAmount += n.total;
    }
  }
  return { placed: list.length, byStatus, awaitingCount, awaitingAmount };
}

/** Percentage change, or null when there is nothing to compare against. */
export function change(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
