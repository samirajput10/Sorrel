"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

import { cn } from "@/components/ui/cn";
import { cart } from "@/lib/client/cart";
import { toast } from "@/lib/client/toast";
import type { ColorOption, SizeOption } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/format";

export interface QuickAddProduct {
  slug: string;
  name: string;
  price: number;
  colors: ColorOption[];
  sizes?: SizeOption[];
  stock: Record<string, number>;
  /** Primary image per colour id. */
  images: Record<string, string>;
}

const key = (c: string, s?: string | null) => (s ? `${c}/${s}` : c);

export function QuickAdd({ product }: { product: QuickAddProduct }) {
  const [open, setOpen] = useState(false);
  const firstInStock = product.colors.find((c) =>
    product.sizes?.length ? product.sizes.some((s) => (product.stock[key(c.id, s.id)] ?? 0) > 0) : (product.stock[c.id] ?? 0) > 0,
  );
  const [colorId, setColorId] = useState(firstInStock?.id ?? product.colors[0].id);
  const [sizeId, setSizeId] = useState<string | null>(null);
  const simple = product.colors.length === 1 && !product.sizes?.length;
  const soldOut = !firstInStock;

  const add = (c: string, s: string | null) => {
    const color = product.colors.find((x) => x.id === c)!;
    const size = product.sizes?.find((x) => x.id === s) ?? null;
    const stock = product.stock[key(c, s)] ?? 0;
    if (stock <= 0) return;
    cart.add({
      slug: product.slug,
      name: product.name,
      colorId: c,
      colorName: product.colors.length === 1 && color.id === "default" ? "" : color.name,
      sizeId: size?.id ?? null,
      sizeName: size?.name ?? null,
      price: product.price + (size?.priceDelta ?? 0),
      image: product.images[c] ?? Object.values(product.images)[0] ?? "/images/placeholder.svg",
      maxQuantity: stock,
    });
    setOpen(false);
    cart.open();
    toast(`Added ${product.name} to your bag`, { tone: "success" });
  };

  if (soldOut) {
    return (
      <span className="pointer-events-none absolute inset-x-3 bottom-3 hidden rounded-full bg-paper/90 py-2.5 text-center text-xs font-medium text-muted md:block">
        Sold out
      </span>
    );
  }

  const trigger = () => (simple ? add(colorId, null) : setOpen(true));
  const needsSize = !!product.sizes?.length;

  return (
    <>
      {/* Touch: compact icon button. Pointer: full-width bar on hover/focus. */}
      <button
        type="button"
        onClick={trigger}
        aria-label={simple ? `Add ${product.name} to bag` : `Choose options for ${product.name}`}
        className="absolute bottom-2.5 right-2.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-paper/90 shadow-sm backdrop-blur-sm md:hidden"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={trigger}
        className="absolute inset-x-3 bottom-3 hidden translate-y-2 rounded-full bg-paper/95 py-2.5 text-xs font-medium text-ink opacity-0 shadow-sm backdrop-blur-sm transition-[opacity,transform,background-color] duration-300 ease-out-soft hover:bg-ink hover:text-paper focus-visible:translate-y-0 focus-visible:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 md:block"
      >
        {simple ? "Add to bag" : "Quick add"}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Quick add ${product.name}`}
          className="absolute inset-x-2 bottom-2 z-10 animate-slide-up rounded-md bg-paper p-3 shadow-pop"
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium">{product.colors.length > 1 || colorId !== "default" ? product.colors.find((c) => c.id === colorId)?.name : "Choose a size"}</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close quick add" className="-m-1 rounded-full p-1 hover:bg-paper-2">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {product.colors.length > 1 && (
            <div className="mb-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {product.colors.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={c.id === colorId}
                  aria-label={c.name}
                  onClick={() => setColorId(c.id)}
                  className={cn(
                    "h-7 w-7 rounded-full border border-ink/15 ring-offset-2 ring-offset-paper transition-shadow",
                    c.id === colorId && "ring-[1.5px] ring-ink",
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          )}
          {needsSize ? (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose a size to add">
              {product.sizes!.map((s) => {
                const out = (product.stock[key(colorId, s.id)] ?? 0) <= 0;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={out}
                    onClick={() => {
                      setSizeId(s.id);
                      add(colorId, s.id);
                    }}
                    className={cn(
                      "min-w-12 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      out ? "border-line text-muted line-through" : "border-line-strong hover:border-ink hover:bg-ink hover:text-paper",
                      sizeId === s.id && "border-ink",
                    )}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              disabled={(product.stock[colorId] ?? 0) <= 0}
              onClick={() => add(colorId, null)}
              className="w-full rounded-full bg-ink py-2 text-xs font-medium text-paper hover:bg-ink-2 disabled:opacity-50"
            >
              {(product.stock[colorId] ?? 0) > 0 ? `Add to bag — ${formatPrice(product.price)}` : "Sold out in this colour"}
            </button>
          )}
        </div>
      )}
    </>
  );
}
