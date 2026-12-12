"use client";

import { Lock, ShoppingBag } from "lucide-react";

import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { lineKey, selectCount, selectSubtotal, useCart } from "@/lib/client/cart";
import { useHydrated } from "@/lib/client/store";
import { computeTotals } from "@/lib/pricing";

import { CartLineItem } from "./cart-line";
import { OrderTotals } from "./order-totals";
import { PromoCode } from "./promo-code";
import { ShippingProgress } from "./shipping-progress";

export function CartView() {
  const hydrated = useHydrated();
  const lines = useCart((s) => s.lines);
  const promo = useCart((s) => s.promo);
  const count = useCart(selectCount);
  const subtotal = useCart(selectSubtotal);

  if (!hydrated) {
    return (
      <div className="grid gap-10 lg:grid-cols-12" role="status" aria-label="Loading your bag">
        <div className="space-y-6 lg:col-span-7" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="flex gap-4">
              <div className="skeleton h-[140px] w-[112px]" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-1/2" />
                <div className="skeleton h-3 w-1/4" />
              </div>
            </div>
          ))}
        </div>
        <div className="skeleton h-72 rounded-lg lg:col-span-4 lg:col-start-9" aria-hidden="true" />
      </div>
    );
  }

  if (!lines.length) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.5} />}
        title="Your bag is empty"
        action={<LinkButton href="/shop">Continue shopping</LinkButton>}
        className="rounded-lg border border-line"
      >
        Looks like you haven&apos;t added anything yet. Our best sellers are a good place to start.
      </EmptyState>
    );
  }

  const totals = computeTotals(subtotal, "standard", promo);

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <p className="mb-2 text-sm text-muted">{count} {count === 1 ? "item" : "items"}</p>
        <ul className="divide-y divide-line border-y border-line">
          {lines.map((l) => (
            <CartLineItem key={lineKey(l)} line={l} />
          ))}
        </ul>
      </div>
      <aside className="lg:col-span-4 lg:col-start-9" aria-labelledby="summary-title">
        <div className="space-y-5 rounded-lg bg-paper-2 p-6 lg:sticky lg:top-24">
          <h2 id="summary-title" className="text-lg font-medium">
            Order summary
          </h2>
          <ShippingProgress subtotal={totals.subtotal - totals.discount} />
          <PromoCode />
          <OrderTotals totals={totals} promo={promo} shippingLabel="Standard" />
          <LinkButton href="/checkout" size="lg" full>
            <Lock className="h-4 w-4" aria-hidden="true" /> Secure checkout
          </LinkButton>
          <p className="text-center text-xs text-muted">Free returns within 30 days</p>
        </div>
      </aside>
    </div>
  );
}
