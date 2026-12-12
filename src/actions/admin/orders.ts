"use server";

import { refresh, updateTag } from "next/cache";

import { CATALOG_TAG } from "@/lib/catalog";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders";
import { actor, adminAction, type ActionResult } from "@/lib/server/admin-action";
import { addOrderNote, cancelOrder, markOrderPaid, refundOrder, setOrderTracking, updateOrderStatus, type OrderResult } from "@/lib/server/data/orders";
import { toCents } from "@/lib/server/data/products";

const ID = /^[A-Za-z0-9]{10,40}$/;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

function done(res: OrderResult, message: string, stockMoved = false): ActionResult {
  if (!res.ok) return { ok: false, message: res.message };
  if (stockMoved) updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message };
}

export async function setOrderStatusAction(id: string, status: string, note?: string): Promise<ActionResult> {
  return adminAction("orders:edit", async (admin) => {
    if (!ID.test(id) || !ORDER_STATUSES.includes(status as OrderStatus)) return { ok: false, message: "Invalid request." };
    const res = await updateOrderStatus(id, status as OrderStatus, actor(admin), text(note, 300) || undefined);
    return done(res, `Order marked ${status}.`, status === "cancelled");
  });
}

export async function cancelOrderAction(id: string, reason: string, restock: boolean): Promise<ActionResult> {
  return adminAction("orders:edit", async (admin) => {
    if (!ID.test(id)) return { ok: false, message: "Invalid request." };
    const r = text(reason, 300);
    if (r.length < 3) return { ok: false, message: "Give a short reason for the cancellation.", errors: { reason: "Required" } };
    const res = await cancelOrder(id, actor(admin), r, restock === true);
    return done(res, restock ? "Order cancelled and items returned to stock." : "Order cancelled.", restock === true);
  });
}

export async function markPaidAction(id: string): Promise<ActionResult> {
  return adminAction("orders:edit", async (admin) => {
    if (!ID.test(id)) return { ok: false, message: "Invalid request." };
    return done(await markOrderPaid(id, actor(admin)), "Payment recorded.");
  });
}

export async function refundOrderAction(id: string, input: { amount: string; reason: string; restock: { index: number; qty: number }[] }): Promise<ActionResult> {
  return adminAction("orders:refund", async (admin) => {
    if (!ID.test(id)) return { ok: false, message: "Invalid request." };
    const amount = toCents(String(input?.amount ?? ""));
    if (amount == null || amount <= 0) return { ok: false, message: "Enter a refund amount, e.g. 25 or 25.50.", errors: { amount: "Invalid amount" } };
    const reason = text(input?.reason, 300);
    if (reason.length < 3) return { ok: false, message: "Give a reason for the refund.", errors: { reason: "Required" } };
    const restock = (Array.isArray(input?.restock) ? input.restock : [])
      .slice(0, 100)
      .map((l) => ({ index: Number(l?.index), qty: Number(l?.qty) }))
      .filter((l) => Number.isInteger(l.index) && l.index >= 0 && Number.isInteger(l.qty) && l.qty > 0);
    const res = await refundOrder(id, { amount, reason, restock }, actor(admin));
    return done(res, restock.length ? "Refund recorded and items restocked." : "Refund recorded.", restock.length > 0);
  });
}

export async function addOrderNoteAction(id: string, note: string): Promise<ActionResult> {
  return adminAction("orders:edit", async (admin) => {
    if (!ID.test(id)) return { ok: false, message: "Invalid request." };
    const n = typeof note === "string" ? note.trim().slice(0, 1000) : "";
    if (!n) return { ok: false, message: "Write a note first." };
    return done(await addOrderNote(id, n, actor(admin)), "Note added.");
  });
}

export async function setTrackingAction(id: string, carrier: string, number: string): Promise<ActionResult> {
  return adminAction("orders:edit", async (admin) => {
    if (!ID.test(id)) return { ok: false, message: "Invalid request." };
    const c = text(carrier, 40);
    const n = text(number, 60);
    if (!c || !/^[A-Za-z0-9 -]{4,60}$/.test(n)) return { ok: false, message: "Enter a carrier and a valid tracking number." };
    return done(await setOrderTracking(id, c, n, actor(admin)), "Tracking saved.");
  });
}

export async function bulkOrderStatusAction(ids: string[], status: string): Promise<ActionResult<{ updated: number; failed: string[] }>> {
  return adminAction("orders:edit", async (admin) => {
    if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every((i) => ID.test(i))) return { ok: false, message: "Select some orders first." };
    if (status !== "processing" && status !== "shipped" && status !== "delivered") return { ok: false, message: "Choose processing, shipped or delivered." };
    let updated = 0;
    const failed: string[] = [];
    for (const id of ids) {
      const r = await updateOrderStatus(id, status, actor(admin));
      if (r.ok) updated++;
      else failed.push(id);
    }
    refresh();
    return { ok: true, data: { updated, failed }, message: `${updated} order${updated === 1 ? "" : "s"} marked ${status}${failed.length ? `; ${failed.length} skipped (status didn't allow it)` : ""}.` };
  });
}
