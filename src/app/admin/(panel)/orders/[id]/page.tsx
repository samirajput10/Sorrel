import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { OrderActions } from "@/components/admin/order-actions";
import { Card, PageHeader, PageSkeleton, PaymentBadge, StatusBadge } from "@/components/admin/ui";
import { dateTime, money } from "@/lib/admin-format";
import { PAYMENT_LABEL, STATUS_LABEL, type OrderStatus, type PaymentStatus } from "@/lib/orders";
import { SHIPPING_METHODS } from "@/lib/pricing";
import { can, requireAdmin } from "@/lib/server/auth";
import { findOrder } from "@/lib/server/data/orders";
import { storeTimezone } from "@/lib/server/store";
import { COUNTRIES } from "@/lib/validation";

export const metadata: Metadata = { title: "Order" };

function eventText(e: { type: string; from?: string; to?: string; note?: string }) {
  const label = (v?: string) => (v ? (STATUS_LABEL[v as OrderStatus] ?? PAYMENT_LABEL[v as PaymentStatus] ?? v) : "");
  switch (e.type) {
    case "created":
      return e.note ?? "Order placed";
    case "status":
      return `Status: ${label(e.from)} → ${label(e.to)}`;
    case "payment":
      return `Payment: ${label(e.from)} → ${label(e.to)}`;
    case "refund":
      return e.note ?? "Refund issued";
    case "tracking":
      return `Tracking added: ${e.note}`;
    default:
      return "Note";
  }
}

async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin("orders:view", `/admin/orders/${id}`);
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) notFound();
  const order = await findOrder(id);
  if (!order) notFound();
  const tz = storeTimezone();
  const a = order.shippingAddress;
  const refunded = order.refundedTotal ?? 0;
  const history = [...(order.history ?? [])].reverse();

  return (
    <>
      <PageHeader
        back={{ href: "/admin/orders", label: "Orders" }}
        title={`Order ${order.number}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            Placed {dateTime(order.createdAt, tz)}
            <StatusBadge status={order.status} />
            <PaymentBadge status={order.payment.status} />
          </span>
        }
      />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card title="Items" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {order.items.map((i, idx) => (
                <li key={idx} className="flex items-center gap-4 px-5 py-3">
                  <div className="relative h-16 w-13 shrink-0 overflow-hidden rounded-sm bg-photo">
                    <Image src={i.image} alt="" fill sizes="52px" quality={70} className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <Link href={`/admin/products/${i.productId}`} className="font-medium underline-offset-4 hover:underline">
                      {i.name}
                    </Link>
                    <p className="text-xs text-muted">
                      {[i.sku, i.colorName, i.sizeName].filter(Boolean).join(" · ")}
                      {i.restocked ? ` · ${i.restocked} returned to stock` : ""}
                    </p>
                  </div>
                  <p className="text-sm tabular-nums text-muted">
                    {i.quantity} × {money(i.unitPrice)}
                  </p>
                  <p className="w-24 text-right text-sm font-medium tabular-nums">{money(i.unitPrice * i.quantity)}</p>
                </li>
              ))}
            </ul>
            <dl className="ml-auto max-w-xs space-y-1.5 border-t border-line px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="tabular-nums">{money(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">Discount{order.promoCode ? ` (${order.promoCode})` : ""}</dt>
                  <dd className="tabular-nums">−{money(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Shipping ({SHIPPING_METHODS[order.shippingMethod]?.label ?? order.shippingMethod})</dt>
                <dd className="tabular-nums">{money(order.shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-1.5 font-medium">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(order.total)}</dd>
              </div>
              {refunded > 0 && (
                <>
                  <div className="flex justify-between text-danger">
                    <dt>Refunded</dt>
                    <dd className="tabular-nums">−{money(refunded)}</dd>
                  </div>
                  <div className="flex justify-between font-medium">
                    <dt>Net</dt>
                    <dd className="tabular-nums">{money(order.total - refunded)}</dd>
                  </div>
                </>
              )}
            </dl>
          </Card>

          <Card title="History" description="Every change to this order, newest first">
            <ol className="space-y-4">
              {history.map((e, i) => (
                <li key={i} className="relative flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.type === "note" ? "bg-line-strong" : "bg-moss"}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-medium">{eventText(e)}</p>
                    {e.note && e.type !== "created" && e.type !== "refund" && e.type !== "tracking" && <p className="mt-0.5 whitespace-pre-line text-ink-2">{e.note}</p>}
                    <p className="mt-0.5 text-xs text-muted">
                      {dateTime(e.at, tz)} · {e.by}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Actions">
            <OrderActions
              id={order.id}
              number={order.number}
              status={order.status}
              paymentStatus={order.payment.status}
              method={order.payment.method}
              total={order.total}
              refundable={order.total - refunded}
              items={order.items.map((i, index) => ({
                index,
                name: i.name,
                variant: [i.colorName, i.sizeName].filter(Boolean).join(" · ") || "—",
                quantity: i.quantity,
                restockable: i.quantity - (i.restocked ?? 0),
              }))}
              tracking={order.tracking}
              canEdit={can(admin.role, "orders:edit")}
              canRefund={can(admin.role, "orders:refund")}
            />
          </Card>
          <Card title="Customer">
            <p className="text-sm font-medium">{order.customerName}</p>
            <p className="text-sm">
              <a href={`mailto:${order.email}`} className="underline-offset-4 hover:underline">
                {order.email}
              </a>
            </p>
            {a.phone && <p className="text-sm text-ink-2">{a.phone}</p>}
            <p className="mt-2 text-xs text-muted">
              {order.userId ? (
                can(admin.role, "customers:view") ? (
                  <Link href={`/admin/customers/${order.userId}`} className="underline underline-offset-4">
                    View customer account
                  </Link>
                ) : (
                  "Registered customer"
                )
              ) : (
                "Guest checkout"
              )}
            </p>
            <h3 className="mt-4 text-sm font-medium">Shipping address</h3>
            <address className="mt-1 text-sm not-italic leading-relaxed text-ink-2">
              {a.firstName} {a.lastName}
              <br />
              {a.address1}
              {a.address2 && (
                <>
                  <br />
                  {a.address2}
                </>
              )}
              <br />
              {a.city}
              {a.region ? `, ${a.region}` : ""} {a.postalCode}
              <br />
              {COUNTRIES.find((c) => c.code === a.country)?.name ?? a.country}
            </address>
            {order.tracking && (
              <p className="mt-3 text-sm">
                <span className="text-muted">Tracking:</span> {order.tracking.carrier} {order.tracking.number}
              </p>
            )}
          </Card>
          <Card title="Payment">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Method</dt>
                <dd>{order.payment.method === "card" ? `${order.payment.brand ?? "Card"} ·· ${order.payment.last4 ?? ""} (test mode)` : "Pay on delivery"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Status</dt>
                <dd>
                  <PaymentBadge status={order.payment.status} />
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Paid</dt>
                <dd>{order.payment.paidAt ? dateTime(order.payment.paidAt, tz) : "Not yet"}</dd>
              </div>
            </dl>
            {(order.refunds ?? []).length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-medium">Refunds</h3>
                <ul className="mt-1 space-y-2 text-sm">
                  {order.refunds!.map((r) => (
                    <li key={r.id} className="rounded-md bg-paper px-3 py-2">
                      <span className="font-medium tabular-nums">{money(r.amount)}</span> · {r.reason}
                      <span className="block text-xs text-muted">
                        {dateTime(r.at, tz)} · {r.by}
                        {r.restocked ? " · items restocked" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

export default function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={5} />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}
