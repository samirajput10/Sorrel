"use client";

import { Heart, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Price } from "@/components/ui/price";
import { Stars } from "@/components/ui/rating";
import { useProductIndex } from "@/lib/client/catalog-index";
import { useHydrated } from "@/lib/client/store";
import { toggleWishlist, useWishlist } from "@/lib/client/wishlist";
import { pluralize } from "@/lib/format";

const identity = (s: string[]) => s;

function GridSkeleton({ count }: { count: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div className="skeleton aspect-[4/5] rounded-md" />
          <div className="skeleton mt-3 h-4 w-3/4" />
          <div className="skeleton mt-2 h-4 w-1/3" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Saved products, stored in localStorage. `limit` renders a compact preview
 * (used on the account dashboard).
 */
export function WishlistView({ limit }: { limit?: number }) {
  const hydrated = useHydrated();
  const all = useWishlist(identity);
  const slugs = hydrated ? all : [];
  const index = useProductIndex(slugs.length > 0);

  if (!hydrated) return <div role="status" aria-label="Loading wishlist"><GridSkeleton count={limit ?? 4} /></div>;

  if (!slugs.length) {
    return (
      <EmptyState
        icon={<Heart className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />}
        title="Nothing saved yet"
        action={<LinkButton href="/shop">Browse the shop</LinkButton>}
        className={limit ? "rounded-lg bg-paper-2 py-12" : undefined}
      >
        Tap the heart on any piece to keep it here for later.
      </EmptyState>
    );
  }

  if (index.status === "error") {
    return (
      <p role="alert" className="rounded-lg bg-paper-2 p-6 text-sm text-muted">
        We couldn&apos;t load your saved pieces right now. Please refresh the page to try again.
      </p>
    );
  }
  if (index.status === "loading") return <div role="status" aria-label="Loading wishlist"><GridSkeleton count={Math.min(slugs.length, limit ?? 8)} /></div>;

  // Drop slugs that no longer exist in the catalogue.
  const items = slugs.map((s) => index.items.find((p) => p.slug === s)).filter((p) => p !== undefined);
  const shown = limit ? items.slice(0, limit) : items;

  return (
    <div>
      {!limit && (
        <p className="mb-6 text-sm text-muted" aria-live="polite">
          {pluralize(items.length, "saved piece")}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 lg:grid-cols-4">
        {shown.map((p) => (
          <li key={p.slug} className="group relative">
            <Link href={`/products/${p.slug}`} className="block">
              <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-photo">
                <Image
                  src={p.image}
                  alt={p.name}
                  fill
                  sizes="(min-width: 1024px) 23vw, 46vw"
                  quality={70}
                  className="object-cover transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]"
                />
              </div>
              <p className="mt-3 text-xs text-muted">{p.categoryName}</p>
              <h3 className="mt-0.5 text-[0.95rem] font-medium leading-snug group-hover:underline group-hover:underline-offset-4">{p.name}</h3>
              <div className="mt-1 flex items-center justify-between gap-2">
                <Price price={p.price} compareAt={p.compareAtPrice} size="sm" />
                <span className="hidden items-center gap-1 text-xs text-muted sm:flex"><Stars value={p.rating} size={12} />{p.rating.toFixed(1)}</span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => toggleWishlist(p.slug, p.name)}
              className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 text-ink shadow-sm transition-colors hover:bg-paper"
              aria-label={`Remove ${p.name} from wishlist`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {limit && items.length > limit && (
        <p className="mt-6 text-sm">
          <Link href="/wishlist" className="link-underline font-medium">
            View all {items.length} saved pieces
          </Link>
        </p>
      )}
    </div>
  );
}
