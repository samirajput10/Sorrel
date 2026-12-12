import { formatPrice } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/pricing";

export function ShippingProgress({ subtotal }: { subtotal: number }) {
  const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
  const pct = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);
  return (
    <div>
      <p className="text-xs text-ink-2">
        {remaining > 0 ? (
          <>
            You&apos;re <strong className="font-semibold">{formatPrice(remaining)}</strong> away from free standard shipping.
          </>
        ) : (
          <>Your order ships free.</>
        )}
      </p>
      <div
        className="mt-2 h-1 overflow-hidden rounded-full bg-stone"
        role="progressbar"
        aria-label="Progress to free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className="h-full rounded-full bg-moss transition-[width] duration-500 ease-out-soft" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
