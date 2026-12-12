import { can, getAdmin } from "@/lib/server/auth";
import { dec, download, toCsv } from "@/lib/server/csv";
import { exportOrders } from "@/lib/server/data/orders";
import { parseOrderQuery } from "@/lib/server/order-query";
import { rateLimit } from "@/lib/server/rate-limit";
import { storeTimezone } from "@/lib/server/store";
import { dayKey } from "@/lib/tz";

/** CSV of orders matching the same filters as the orders list. Admin only. */
export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!can(admin.role, "orders:view")) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (!rateLimit(`export:${admin.id}`, 30, 60_000).ok) return Response.json({ error: "Too many exports" }, { status: 429 });

  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { q } = parseOrderQuery(sp);
  const tz = storeTimezone();
  const orders = await exportOrders(q, tz);
  const local = (iso?: string) =>
    iso ? new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium", timeZone: tz }).format(new Date(iso)) : "";
  const rows: unknown[][] = [
    [
      "Order", "Placed (" + tz + ")", "Status", "Payment status", "Payment method", "Paid at", "Customer", "Email", "Items", "Units",
      "Subtotal", "Discount", "Shipping", "Total", "Refunded", "Promo code", "Shipping method", "City", "Postal code", "Country", "Tracking",
    ],
    ...orders.map((o) => [
      o.number,
      local(o.createdAt),
      o.status,
      o.payment.status,
      o.payment.method === "card" ? "card" : "pay on delivery",
      local(o.payment.paidAt),
      o.customerName,
      o.email,
      o.items.map((i) => `${i.quantity}x ${i.name}${i.sku ? ` [${i.sku}]` : ""}${[i.colorName, i.sizeName].filter(Boolean).length ? ` (${[i.colorName, i.sizeName].filter(Boolean).join(", ")})` : ""}`).join("; "),
      o.items.reduce((s, i) => s + i.quantity, 0),
      dec(o.subtotal),
      dec(o.discount),
      dec(o.shipping),
      dec(o.total),
      dec(o.refundedTotal ?? 0),
      o.promoCode ?? "",
      o.shippingMethod,
      o.shippingAddress.city,
      o.shippingAddress.postalCode,
      o.shippingAddress.country,
      o.tracking ? `${o.tracking.carrier} ${o.tracking.number}` : "",
    ]),
  ];
  return download(toCsv(rows), `sorrel-orders-${dayKey(Date.now(), tz)}.csv`, "text/csv; charset=utf-8");
}
