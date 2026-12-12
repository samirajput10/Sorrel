import "server-only";

import type { OrderRecord, OrderStatus, PaymentStatus } from "@/lib/server/db";

type LegacyOrder = Omit<OrderRecord, "status" | "payment"> & {
  status: OrderStatus | "confirmed" | "awaiting-payment";
  payment: Omit<OrderRecord["payment"], "status"> & { status: PaymentStatus | "authorized" | "pending" };
};

export function searchText(o: Pick<OrderRecord, "number" | "email" | "shippingAddress">): string {
  const a = o.shippingAddress;
  return [o.number, o.email, a.firstName, a.lastName, `${a.firstName} ${a.lastName}`, a.city, a.postalCode].join(" ").toLowerCase();
}

/** Upgrade orders written before the admin existed to the current shape. */
export function normalizeOrder(raw: OrderRecord | LegacyOrder): OrderRecord {
  const o = raw as LegacyOrder;
  let status = o.status as OrderStatus;
  let payStatus = o.payment.status as PaymentStatus;
  let paidAt = o.payment?.paidAt;
  if (o.status === "confirmed" || o.status === "awaiting-payment") status = "pending";
  if (o.payment.status === "authorized") {
    payStatus = "paid";
    paidAt ??= o.createdAt;
  } else if (o.payment.status === "pending") {
    payStatus = "unpaid";
  }
  return {
    ...(o as unknown as OrderRecord),
    status,
    payment: { ...o.payment, status: payStatus, ...(paidAt ? { paidAt } : {}) },
    customerName: o.customerName ?? (o.shippingAddress ? `${o.shippingAddress.firstName} ${o.shippingAddress.lastName}` : undefined),
    refunds: o.refunds ?? [],
    refundedTotal: o.refundedTotal ?? 0,
    history: o.history ?? [{ at: o.createdAt, type: "created", note: "Order placed", by: "Customer" }],
    search: o.search ?? (o.shippingAddress ? searchText(o) : undefined),
    rev: o.rev ?? 0,
  };
}
