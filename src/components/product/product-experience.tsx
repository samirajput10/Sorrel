"use client";

import { Check, Package, RotateCcw, Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Price } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { cart } from "@/lib/client/cart";
import { trackRecentlyViewed } from "@/lib/client/recent";
import { toast } from "@/lib/client/toast";
import { hasColorChoice } from "@/lib/catalog/helpers";
import type { ColorOption, ProductImage, SizeOption } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD, MAX_QTY_PER_LINE } from "@/lib/pricing";

import { ProductGallery } from "./gallery";
import { WishlistButton } from "./wishlist-button";

export interface ExperienceProduct {
  slug: string;
  name: string;
  categoryName: string;
  tagline: string;
  price: number;
  compareAtPrice?: number;
  rating: number;
  reviewCount: number;
  colors: ColorOption[];
  sizes?: SizeOption[];
  stock: Record<string, number>;
  imagesByColor: Record<string, ProductImage[]>;
  initialColor: string;
  initialSize: string | null;
}

const key = (c: string, s: string | null) => (s ? `${c}/${s}` : c);

export function ProductExperience({ product }: { product: ExperienceProduct }) {
  const [colorId, setColorId] = useState(product.initialColor);
  const [sizeId, setSizeId] = useState<string | null>(product.initialSize);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const addRef = useRef<HTMLDivElement>(null);
  const [showSticky, setShowSticky] = useState(false);

  useEffect(() => {
    trackRecentlyViewed(product.slug);
  }, [product.slug]);

  useEffect(() => {
    const el = addRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowSticky(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const color = product.colors.find((c) => c.id === colorId) ?? product.colors[0];
  const showColors = hasColorChoice(product);
  const size = product.sizes?.find((s) => s.id === sizeId) ?? null;
  const stock = product.stock[key(color.id, size?.id ?? null)] ?? 0;
  const price = product.price + (size?.priceDelta ?? 0);
  const compareAt = product.compareAtPrice ? product.compareAtPrice + (size?.priceDelta ?? 0) : undefined;
  const maxQty = Math.max(1, Math.min(MAX_QTY_PER_LINE, stock));
  const quantity = Math.min(qty, maxQty);

  const colorAvailable = (c: string) =>
    product.sizes?.length ? product.sizes.some((s) => (product.stock[key(c, s.id)] ?? 0) > 0) : (product.stock[c] ?? 0) > 0;

  const add = () => {
    if (stock <= 0) return;
    const n = cart.add(
      {
        slug: product.slug,
        name: product.name,
        colorId: color.id,
        colorName: showColors ? color.name : "",
        sizeId: size?.id ?? null,
        sizeName: size?.name ?? null,
        price,
        image: product.imagesByColor[color.id][0].src,
        maxQuantity: stock,
      },
      quantity,
    );
    if (n <= 0) {
      toast(`You already have the maximum available of ${product.name} in your bag`, { tone: "error" });
      return;
    }
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2000);
    cart.open();
  };

  const stockLine =
    stock <= 0 ? (
      <span className="text-danger">Sold out in this {product.sizes?.length ? "option" : "colour"}</span>
    ) : stock <= 5 ? (
      <span className="text-clay">Only {stock} left — order soon</span>
    ) : (
      <span className="text-success">In stock — ships in 1–2 business days</span>
    );

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-7">
        <ProductGallery images={product.imagesByColor[color.id]} name={product.name} />
      </div>

      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <p className="eyebrow">{product.categoryName}</p>
          <h1 className="heading-display mt-2 text-[2rem] leading-tight md:text-[2.4rem]">{product.name}</h1>
          <a href="#reviews" className="mt-2 inline-flex hover:underline underline-offset-4">
            <Rating value={product.rating} count={product.reviewCount} size={15} className="text-sm" />
          </a>
          <div className="mt-4 flex items-center gap-3">
            <Price price={price} compareAt={compareAt} size="lg" />
            {compareAt && compareAt > price && (
              <span className="rounded-full bg-clay-soft px-2.5 py-1 text-xs font-medium text-clay">
                Save {formatPrice(compareAt - price)}
              </span>
            )}
          </div>
          <p className="mt-4 text-ink-2">{product.tagline}.</p>

          <div className="mt-7 space-y-6 border-t border-line pt-6">
            {showColors && (
            <fieldset>
              <legend className="mb-3 text-sm">
                <span className="font-medium">Colour:</span> <span className="text-ink-2">{color.name}</span>
              </legend>
              <div className="flex flex-wrap gap-3">
                {product.colors.map((c) => {
                  const available = colorAvailable(c.id);
                  return (
                    <label key={c.id} className="relative cursor-pointer" title={c.name}>
                      <input
                        type="radio"
                        name="color"
                        value={c.id}
                        checked={c.id === color.id}
                        onChange={() => setColorId(c.id)}
                        className="peer sr-only"
                        aria-label={`${c.name}${available ? "" : " (sold out)"}`}
                      />
                      <span
                        className={cn(
                          "block h-10 w-10 rounded-full border border-ink/15 ring-offset-[3px] ring-offset-paper transition-shadow peer-checked:ring-[1.5px] peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink",
                          !available && "opacity-40",
                        )}
                        style={{ backgroundColor: c.hex }}
                      />
                      {!available && (
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
                          <span className="h-px w-11 rotate-45 bg-ink/60" />
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            )}

            {product.sizes?.length ? (
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Size</legend>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => {
                    const out = (product.stock[key(color.id, s.id)] ?? 0) <= 0;
                    return (
                      <label key={s.id} className="cursor-pointer">
                        <input
                          type="radio"
                          name="size"
                          value={s.id}
                          checked={s.id === size?.id}
                          onChange={() => setSizeId(s.id)}
                          className="peer sr-only"
                        />
                        <span
                          className={cn(
                            "flex min-w-20 flex-col items-center rounded-md border px-4 py-2 text-sm transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                            out ? "border-line text-muted" : "border-line-strong hover:border-ink",
                          )}
                        >
                          <span className={cn("font-medium", out && "line-through")}>{s.name}</span>
                          <span className="text-[0.7rem] opacity-75">
                            {out ? "Sold out" : s.note}
                            {!out && s.priceDelta ? ` · +${formatPrice(s.priceDelta)}` : ""}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <p className="flex items-center gap-2 text-sm font-medium" aria-live="polite">
              <span className={cn("h-2 w-2 rounded-full", stock <= 0 ? "bg-danger" : stock <= 5 ? "bg-clay" : "bg-success")} aria-hidden="true" />
              {stockLine}
            </p>

            <div ref={addRef} className="flex flex-wrap items-center gap-3">
              <QuantityStepper value={quantity} max={maxQty} onChange={setQty} label="Quantity" />
              <Button size="lg" className="h-12 min-w-0 flex-1" onClick={add} disabled={stock <= 0}>
                {stock <= 0 ? (
                  "Sold out"
                ) : added ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" /> Added to bag
                  </>
                ) : (
                  <span className="whitespace-nowrap">
                    Add to bag<span className="max-[430px]:hidden"> — {formatPrice(price * quantity)}</span>
                  </span>
                )}
              </Button>
              <WishlistButton slug={product.slug} name={product.name} variant="inline" />
            </div>
          </div>

          <ul className="mt-7 space-y-3 rounded-md bg-paper-2 p-5 text-sm">
            <li className="flex gap-3">
              <Truck className="h-5 w-5 shrink-0 text-moss" strokeWidth={1.5} aria-hidden="true" />
              <span>
                {price * quantity >= FREE_SHIPPING_THRESHOLD ? "Free standard shipping on this order." : `Free standard shipping over ${formatPrice(FREE_SHIPPING_THRESHOLD)}.`}{" "}
                Express delivery available.
              </span>
            </li>
            <li className="flex gap-3">
              <RotateCcw className="h-5 w-5 shrink-0 text-moss" strokeWidth={1.5} aria-hidden="true" />
              <span>Free returns within 30 days of delivery.</span>
            </li>
            <li className="flex gap-3">
              <Package className="h-5 w-5 shrink-0 text-moss" strokeWidth={1.5} aria-hidden="true" />
              <span>Plastic-free, fully recyclable packaging.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Sticky add-to-bag bar for small screens once the main button scrolls away */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur transition-transform duration-300 ease-out-soft lg:hidden",
          showSticky ? "translate-y-0" : "translate-y-full",
        )}
        aria-hidden={!showSticky}
        inert={!showSticky}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{product.name}</p>
            <p className="flex items-center gap-1 text-xs text-muted">
              {showColors && <span className="h-2.5 w-2.5 rounded-full border border-ink/15" style={{ backgroundColor: color.hex }} aria-hidden="true" />}
              {[showColors ? color.name : null, size?.name].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Button onClick={add} disabled={stock <= 0} className="shrink-0">
            {stock <= 0 ? "Sold out" : `Add — ${formatPrice(price * quantity)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
