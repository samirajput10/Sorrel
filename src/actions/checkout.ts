"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";

import { hasColorChoice, primaryImage, variantKey, variantPrice, variantStock } from "@/lib/catalog/helpers";
import { CATALOG_TAG } from "@/lib/catalog";
import { computeTotals, MAX_QTY_PER_LINE, normalizePromo, type ShippingMethod } from "@/lib/pricing";
import { getCurrentUser } from "@/lib/server/auth";
import { changeStock, reserveStock } from "@/lib/server/data/inventory";
import { insertOrder } from "@/lib/server/data/orders";
import { recordSales } from "@/lib/server/data/products";
import { ensureReady } from "@/lib/server/data/seed";
import { col, DuplicateError, type OrderItem, type OrderRecord, type ProductRecord } from "@/lib/server/db";
import { orderNumber, secureId } from "@/lib/server/ids";
import { rateLimit } from "@/lib/server/rate-limit";
import { cardBrand, clean, digitsOnly, validateCheckout, type CheckoutField, type CheckoutFields, type FieldErrors } from "@/lib/validation";

export interface CheckoutLineInput {
  slug: string;
  colorId: string;
  sizeId: string | null;
  quantity: number;
}

export interface CheckoutInput {
  fields: CheckoutFields;
  lines: CheckoutLineInput[];
  promo: string | null;
}

export type CheckoutResult =
  | { ok: true; orderId: string }
  | {
      ok: false;
      message: string;
      errors?: FieldErrors<CheckoutField>;
      /** Lines that could not be fulfilled, keyed by "slug|color|size". */
      lineErrors?: Record<string, string>;
    };

const FIELD_LIMITS: Record<CheckoutField, number> = {
  email: 254, phone: 20, firstName: 60, lastName: 60, address1: 120, address2: 120, city: 80, region: 80,
  postalCode: 12, country: 2, shippingMethod: 10, paymentMethod: 10, cardName: 80, cardNumber: 23, cardExpiry: 7, cardCvc: 4,
};

function sanitizeFields(raw: unknown): CheckoutFields {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = {} as CheckoutFields;
  for (const key of Object.keys(FIELD_LIMITS) as CheckoutField[]) out[key] = clean(src[key], FIELD_LIMITS[key]);
  out.email = out.email.toLowerCase();
  out.country = out.country.toUpperCase();
  return out;
}

export async function placeOrder(input: CheckoutInput): Promise<CheckoutResult> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] || "local").trim();
  if (!rateLimit(`checkout:${ip}`, 20, 10 * 60_000).ok) {
    return { ok: false, message: "Too many attempts. Please wait a few minutes and try again." };
  }

  const fields = sanitizeFields(input?.fields);
  const errors = validateCheckout(fields);
  if (Object.keys(errors).length) {
    return { ok: false, message: "Please check the highlighted fields.", errors };
  }

  const rawLines = Array.isArray(input?.lines) ? input.lines.slice(0, 50) : [];
  if (!rawLines.length) return { ok: false, message: "Your bag is empty." };

  // Re-price every line from the database (not the page cache); never trust client prices.
  await ensureReady();
  const slugs = [...new Set(rawLines.map((l) => clean(l?.slug, 80)))];
  const found = await col<ProductRecord>("products").find({ slug: { $in: slugs }, status: "active" });
  const bySlug = new Map(found.map((p) => [p.slug, p]));
  const items: OrderItem[] = [];
  const lineErrors: Record<string, string> = {};
  for (const l of rawLines) {
    const slug = clean(l?.slug, 80);
    const colorId = clean(l?.colorId, 40);
    const sizeId = l?.sizeId ? clean(l.sizeId, 40) : null;
    const key = `${slug}|${colorId}|${sizeId ?? ""}`;
    const qty = Number(l?.quantity);
    const product = bySlug.get(slug);
    const color = product?.colors.find((c) => c.id === colorId);
    const size = sizeId ? product?.sizes?.find((s) => s.id === sizeId) : undefined;
    if (!product || !color || (product.sizes?.length ? !size : !!sizeId)) {
      lineErrors[key] = "This item is no longer available.";
      continue;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_LINE) {
      lineErrors[key] = `Choose a quantity between 1 and ${MAX_QTY_PER_LINE}.`;
      continue;
    }
    const stock = variantStock(product, color.id, size?.id);
    if (stock < qty) {
      lineErrors[key] = stock === 0 ? "Sold out." : `Only ${stock} left — please reduce the quantity.`;
      continue;
    }
    items.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      colorId: color.id,
      sku: product.sku,
      category: product.category,
      colorName: hasColorChoice(product) ? color.name : "",
      sizeId: size?.id,
      sizeName: size?.name,
      image: primaryImage(product, color.id).src,
      unitPrice: variantPrice(product, size?.id),
      quantity: qty,
    });
  }
  if (Object.keys(lineErrors).length) {
    return { ok: false, message: "Some items in your bag need attention.", lineErrors };
  }

  const shippingMethod = fields.shippingMethod as ShippingMethod;
  const promo = normalizePromo(input?.promo);
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const totals = computeTotals(subtotal, shippingMethod, promo);
  const userId = (await getCurrentUser())?.id;

  const isCard = fields.paymentMethod === "card";
  const now = new Date().toISOString();
  const order: OrderRecord = {
    id: secureId(),
    number: orderNumber(),
    createdAt: now,
    updatedAt: now,
    userId,
    email: fields.email,
    customerName: `${fields.firstName} ${fields.lastName}`,
    status: "pending",
    items,
    shippingAddress: {
      firstName: fields.firstName,
      lastName: fields.lastName,
      address1: fields.address1,
      address2: fields.address2 || undefined,
      city: fields.city,
      region: fields.region || undefined,
      postalCode: fields.postalCode.toUpperCase(),
      country: fields.country,
      phone: fields.phone || undefined,
    },
    shippingMethod,
    promoCode: promo ?? undefined,
    ...totals,
    // Test-mode payment: the card is validated but never charged or stored.
    payment: isCard
      ? { method: "card", brand: cardBrand(fields.cardNumber), last4: digitsOnly(fields.cardNumber).slice(-4), status: "paid", paidAt: now }
      : { method: "cod", status: "unpaid" },
    refunds: [],
    refundedTotal: 0,
    history: [
      {
        at: now,
        type: "created",
        note: isCard ? "Order placed, paid by card" : "Order placed, pay on delivery",
        by: "Customer",
      },
    ],
  };

  // Take the stock atomically, all lines or none, so two shoppers can never
  // buy the last unit twice.
  const reserved = await reserveStock(
    items.map((i) => ({ productId: i.productId, key: variantKey(i.colorId, i.sizeId), quantity: i.quantity })),
    { reason: "order", by: "Customer", orderId: order.id, orderNumber: order.number },
  );
  if (!reserved.ok) {
    const item = items.find((i) => i.productId === reserved.failed.productId && variantKey(i.colorId, i.sizeId) === reserved.failed.key)!;
    updateTag(CATALOG_TAG);
    return {
      ok: false,
      message: "Some items in your bag need attention.",
      lineErrors: { [`${item.slug}|${item.colorId}|${item.sizeId ?? ""}`]: "Sold out while you were checking out." },
    };
  }

  for (let attempt = 0; ; attempt++) {
    try {
      await insertOrder(order);
      break;
    } catch (err) {
      // Order numbers are short and random; on the rare clash, draw another.
      if (err instanceof DuplicateError && err.field === "number" && attempt < 5) {
        order.number = orderNumber();
        continue;
      }
      // Could not save the order: give the stock back before failing.
      for (const i of items) {
        await changeStock(i.productId, variantKey(i.colorId, i.sizeId), i.quantity, {
          reason: "correction",
          by: "System",
          note: "Checkout failed, stock returned",
        }).catch(() => null);
      }
      throw err;
    }
  }
  await recordSales(items);
  // Stock and best-seller ranking changed: refresh storefront pages.
  updateTag(CATALOG_TAG);
  return { ok: true, orderId: order.id };
}

export async function checkPromo(code: string): Promise<{ ok: boolean; code?: string }> {
  const c = normalizePromo(code);
  return c ? { ok: true, code: c } : { ok: false };
}
