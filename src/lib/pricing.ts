/** Shared, deterministic pricing rules used by the cart UI and the order API. */

export const FREE_SHIPPING_THRESHOLD = 15000; // cents
export const MAX_QTY_PER_LINE = 10;

export type ShippingMethod = "standard" | "express";

export const SHIPPING_METHODS: Record<ShippingMethod, { label: string; eta: string; price: number }> = {
  standard: { label: "Standard", eta: "3–5 business days", price: 800 },
  express: { label: "Express", eta: "1–2 business days", price: 1800 },
};

export const PROMO_CODES: Record<string, { percent: number; label: string }> = {
  WELCOME10: { percent: 10, label: "10% off your first order" },
};

export function normalizePromo(code: string | null | undefined): string | null {
  const c = (code ?? "").trim().toUpperCase();
  return c && PROMO_CODES[c] ? c : null;
}

export function shippingCost(subtotalAfterDiscount: number, method: ShippingMethod): number {
  if (method === "standard" && subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD) return 0;
  return SHIPPING_METHODS[method].price;
}

export interface Totals {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

export function computeTotals(subtotal: number, method: ShippingMethod, promo: string | null): Totals {
  const p = promo ? PROMO_CODES[promo] : undefined;
  const discount = p ? Math.round((subtotal * p.percent) / 100) : 0;
  const shipping = subtotal > 0 ? shippingCost(subtotal - discount, method) : 0;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}
