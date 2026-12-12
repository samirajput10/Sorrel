import { formatPrice } from "@/lib/format";
import type { Totals } from "@/lib/pricing";

export function OrderTotals({ totals, promo, shippingLabel }: { totals: Totals; promo?: string | null; shippingLabel?: string }) {
  return (
    <dl className="space-y-2.5 text-sm">
      <div className="flex justify-between">
        <dt className="text-ink-2">Subtotal</dt>
        <dd className="tabular-nums">{formatPrice(totals.subtotal)}</dd>
      </div>
      {totals.discount > 0 && (
        <div className="flex justify-between text-success">
          <dt>Discount{promo ? ` (${promo})` : ""}</dt>
          <dd className="tabular-nums">−{formatPrice(totals.discount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-ink-2">Shipping{shippingLabel ? ` · ${shippingLabel}` : ""}</dt>
        <dd className="tabular-nums">{totals.shipping === 0 ? "Free" : formatPrice(totals.shipping)}</dd>
      </div>
      <div className="flex items-baseline justify-between border-t border-line pt-3 text-base font-medium">
        <dt>Total</dt>
        <dd className="tabular-nums">
          <span className="mr-1.5 text-xs font-normal text-muted">USD</span>
          {formatPrice(totals.total)}
        </dd>
      </div>
      <p className="text-xs text-muted">Sales tax and import duties are included in our prices.</p>
    </dl>
  );
}
