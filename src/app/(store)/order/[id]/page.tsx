import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { OrderTotals } from "@/components/cart/order-totals";
import { LinkButton } from "@/components/ui/button";
import { formatDate, formatPrice } from "@/lib/format";
import { FULFILMENT_STEPS, PAYMENT_LABEL, STATUS_CUSTOMER_COPY, STATUS_LABEL } from "@/lib/orders";
import { SHIPPING_METHODS } from "@/lib/pricing";
import { getCurrentUser } from "@/lib/server/auth";
import { findOrder } from "@/lib/server/data/orders";
import { COUNTRIES } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false, follow: false },
};

async function OrderDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) notFound();
  const order = await findOrder(id);
  if (!order) notFound();
  // Orders placed while signed in are only visible to that account.
  if (order.userId && order.userId !== (await getCurrentUser())?.id) notFound();

  const a = order.shippingAddress;
  const country = COUNTRIES.find((c) => c.code === a.country)?.name ?? a.country;
  const cancelled = order.status === "cancelled";
  const awaiting = !cancelled && order.payment.status === "unpaid";
  const justPlaced = order.status === "pending";
  const step = FULFILMENT_STEPS.indexOf(order.status);
  const refunded = order.refundedTotal ?? 0;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="text-center">
        <span
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${cancelled ? "bg-stone text-muted" : "bg-[#e3eee6] text-success"}`}
        >
          {cancelled ? (
            <XCircle className="h-7 w-7" aria-hidden="true" />
          ) : awaiting ? (
            <Clock className="h-7 w-7" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          )}
        </span>
        <p className="eyebrow mt-6">Order {order.number}</p>
        <h1 className="heading-display mt-2 text-[2.2rem] leading-tight md:text-[2.75rem]">
          {cancelled ? "Order cancelled" : justPlaced ? `Thank you, ${a.firstName}` : STATUS_LABEL[order.status]}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-ink-2">
          {cancelled
            ? `${STATUS_CUSTOMER_COPY.cancelled}${refunded ? ` ${formatPrice(refunded)} has been refunded to your original payment method.` : ""}`
            : awaiting
              ? `${STATUS_CUSTOMER_COPY[order.status]} Please have ${formatPrice(order.total)} ready to pay the courier by card or cash on delivery.`
              : STATUS_CUSTOMER_COPY[order.status]}{" "}
          Keep this page as your receipt{order.userId ? " — it's also saved in your order history" : ""}.
        </p>
      </div>

      {!cancelled && (
        <ol className="mx-auto mt-10 grid max-w-xl grid-cols-4 gap-2 text-center text-xs" aria-label="Order progress">
          {FULFILMENT_STEPS.map((st, i) => (
            <li key={st} aria-current={i === step ? "step" : undefined} className={i <= step ? "font-medium text-ink" : "text-muted"}>
              <span className={`mb-2 block h-1 rounded-full ${i <= step ? "bg-moss" : "bg-stone"}`} aria-hidden="true" />
              {STATUS_LABEL[st]}
              <span className="sr-only">{i < step ? " (done)" : i === step ? " (current)" : ""}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-10 grid gap-8 rounded-lg bg-paper-2 p-6 md:grid-cols-2 md:p-8">
        <div className="text-sm">
          <h2 className="font-medium">Delivery</h2>
          <address className="mt-2 not-italic leading-relaxed text-ink-2">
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
            {country}
          </address>
          <p className="mt-3 text-ink-2">
            {SHIPPING_METHODS[order.shippingMethod].label} · {SHIPPING_METHODS[order.shippingMethod].eta}
          </p>
          {order.tracking && (
            <p className="mt-2 text-ink-2">
              Tracking: {order.tracking.carrier} <span className="font-medium tabular-nums">{order.tracking.number}</span>
            </p>
          )}
        </div>
        <div className="text-sm">
          <h2 className="font-medium">Payment</h2>
          <p className="mt-2 text-ink-2">
            {order.payment.method === "card"
              ? `${order.payment.brand} ending in ${order.payment.last4} (test mode)`
              : order.payment.status === "unpaid"
                ? "Pay on delivery — due when your order arrives"
                : "Pay on delivery"}
          </p>
          <p className="mt-1 text-ink-2">
            Status: {PAYMENT_LABEL[order.payment.status]}
            {refunded > 0 && !cancelled ? ` (${formatPrice(refunded)} refunded)` : ""}
          </p>
          <h2 className="mt-5 font-medium">Placed on</h2>
          <p className="mt-2 text-ink-2">{formatDate(order.createdAt)}</p>
        </div>
      </div>

      <section className="mt-10" aria-labelledby="items-title">
        <h2 id="items-title" className="text-lg font-medium">
          Items
        </h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {order.items.map((i) => (
            <li key={`${i.slug}-${i.colorId}-${i.sizeId}`} className="flex items-center gap-4 py-4">
              <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-sm bg-photo">
                <Image src={i.image} alt="" fill sizes="64px" quality={70} className="object-cover" />
              </div>
              <div className="flex-1 text-sm">
                <Link href={`/products/${i.slug}`} className="font-medium hover:underline underline-offset-4">
                  {i.name}
                </Link>
                <p className="text-xs text-muted">
                  {[i.colorName, i.sizeName, `Qty ${i.quantity}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <p className="text-sm tabular-nums">{formatPrice(i.unitPrice * i.quantity)}</p>
            </li>
          ))}
        </ul>
        <div className="ml-auto mt-6 max-w-sm">
          <OrderTotals totals={order} promo={order.promoCode} shippingLabel={SHIPPING_METHODS[order.shippingMethod].label} />
        </div>
      </section>

      <div className="mt-12 flex flex-wrap justify-center gap-3">
        <LinkButton href="/shop">Continue shopping</LinkButton>
        {order.userId ? (
          <LinkButton href="/account" variant="outline">
            View order history
          </LinkButton>
        ) : (
          <LinkButton href="/account/register" variant="outline">
            Create an account
          </LinkButton>
        )}
      </div>
    </div>
  );
}

export default function OrderPage({ params }: PageProps<"/order/[id]">) {
  return (
    <div className="container-x pb-24 pt-10 md:pt-16">
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl space-y-4" role="status" aria-label="Loading order">
            <div className="skeleton mx-auto h-14 w-14 rounded-full" />
            <div className="skeleton mx-auto h-10 w-2/3" />
            <div className="skeleton h-48 rounded-lg" />
          </div>
        }
      >
        <OrderDetails params={params} />
      </Suspense>
    </div>
  );
}
