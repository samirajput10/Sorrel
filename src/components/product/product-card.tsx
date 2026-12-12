import Link from "next/link";

import { Badge } from "@/components/ui/misc";
import { Price } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { discountPercent, hasColorChoice, isInStock, isNew, isOnSale, primaryImage, secondaryImage, totalStock } from "@/lib/catalog/helpers";
import type { Product } from "@/lib/catalog/types";

import { CardImages } from "./card-images";
import { QuickAdd } from "./quick-add";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({ product, preload, headingLevel = 3 }: { product: Product; preload?: boolean; headingLevel?: 2 | 3 }) {
  const href = `/products/${product.slug}`;
  const color = product.colors[0];
  const stock = totalStock(product);
  const low = product.lowStockThreshold ?? 5;
  const image = primaryImage(product, color.id);
  const hover = secondaryImage(product);
  const H = headingLevel === 2 ? "h2" : "h3";
  const badge = !isInStock(product)
    ? { label: "Sold out", tone: "light" as const }
    : isOnSale(product)
      ? { label: `−${discountPercent(product)}%`, tone: "clay" as const }
      : product.tags.includes("limited") || stock <= low
        ? { label: stock <= low ? `Only ${stock} left` : "Limited", tone: "dark" as const }
        : isNew(product)
          ? { label: "New", tone: "light" as const }
          : product.tags.includes("bestseller")
            ? { label: "Best seller", tone: "light" as const }
            : null;

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-photo">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
          <CardImages
            src={image.src}
            hoverSrc={hover?.src}
            alt={hasColorChoice(product) ? `${product.name} in ${color.name}` : product.name}
            preload={preload}
          />
        </Link>
        {badge && <Badge tone={badge.tone} className="absolute left-3 top-3">{badge.label}</Badge>}
        <WishlistButton slug={product.slug} name={product.name} className="absolute right-2.5 top-2.5" />
        <QuickAdd
          product={{
            slug: product.slug,
            name: product.name,
            price: product.price,
            colors: product.colors,
            sizes: product.sizes,
            stock: product.stock,
            images: Object.fromEntries(product.colors.map((c) => [c.id, primaryImage(product, c.id).src])),
          }}
        />
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <H className="text-[0.95rem] font-medium leading-snug">
            <Link href={href} className="hover:underline hover:decoration-1 hover:underline-offset-4">
              {product.name}
            </Link>
          </H>
          <p className="mt-0.5 truncate text-[0.82rem] text-muted">
            {product.colors.length > 1 ? `${product.colors.length} colours` : hasColorChoice(product) ? color.name : product.tagline}
            {product.sizes?.length ? ` · ${product.sizes.length} sizes` : ""}
          </p>
        </div>
        <Price price={product.price} compareAt={product.compareAtPrice} className="shrink-0" />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <Rating value={product.rating} count={product.reviewCount} className="whitespace-nowrap" />
        {product.colors.length > 1 && (
          <ul className="hidden gap-1 sm:flex" aria-label="Available colours">
            {product.colors.slice(0, 4).map((c) => (
              <li key={c.id} title={c.name} className="h-3 w-3 rounded-full border border-ink/15" style={{ backgroundColor: c.hex }}>
                <span className="sr-only">{c.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({ products, preloadFirst = 0, className }: { products: Product[]; preloadFirst?: number; className?: string }) {
  return (
    <ul className={className ?? "grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4"}>
      {products.map((p, i) => (
        <li key={p.slug}>
          <ProductCard product={p} preload={i < preloadFirst} />
        </li>
      ))}
    </ul>
  );
}
