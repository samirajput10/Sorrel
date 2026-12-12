"use client";

import { ShoppingBag } from "lucide-react";

import { buttonClass, LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/sheet";
import { lineKey, selectCount, selectSubtotal, useCart } from "@/lib/client/cart";
import { setUI, useUI } from "@/lib/client/ui";
import { formatPrice } from "@/lib/format";

import { CartLineItem } from "./cart-line";
import { ShippingProgress } from "./shipping-progress";
import Link from "next/link";

export default function CartDrawer() {
  const open = useUI((s) => s.cartOpen);
  const lines = useCart((s) => s.lines);
  const count = useCart(selectCount);
  const subtotal = useCart(selectSubtotal);
  const close = () => setUI({ cartOpen: false });

  return (
    <Sheet open={open} onClose={close} title={count ? `Your bag (${count})` : "Your bag"} titleId="cart-title">
      {lines.length === 0 ? (
        <EmptyState
          className="flex-1"
          icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.5} />}
          title="Your bag is empty"
          action={
            <LinkButton href="/shop" onClick={close}>
              Start shopping
            </LinkButton>
          }
        >
          Browse new arrivals and best sellers — anything you add will be saved here.
        </EmptyState>
      ) : (
        <>
          <div className="border-b border-line px-5 py-4">
            <ShippingProgress subtotal={subtotal} />
          </div>
          <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
            {lines.map((l) => (
              <CartLineItem key={lineKey(l)} line={l} size="sm" onNavigate={close} />
            ))}
          </ul>
          <div className="border-t border-line bg-paper px-5 pb-5 pt-4">
            <div className="flex items-center justify-between text-sm">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums">{formatPrice(subtotal)}</span>
            </div>
            <p className="mt-1 text-xs text-muted">Shipping and discount codes are calculated at checkout.</p>
            <div className="mt-4 grid gap-2">
              <Link href="/checkout" onClick={close} className={buttonClass({ full: true, size: "lg" })}>
                Checkout
              </Link>
              <LinkButton href="/cart" onClick={close} variant="outline" full>
                View bag
              </LinkButton>
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}
