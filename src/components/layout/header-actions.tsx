"use client";

import { Heart, Search, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";

import { selectCount, useCart } from "@/lib/client/cart";
import { setUI } from "@/lib/client/ui";
import { useWishlist } from "@/lib/client/wishlist";

const iconBtn = "relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper-2";

function CountBadge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-semibold leading-none text-paper tabular-nums">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function SearchButton() {
  return (
    <button type="button" className={iconBtn} aria-label="Search products" onClick={() => setUI({ searchOpen: true })}>
      <Search className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
    </button>
  );
}

export function WishlistLink() {
  const n = useWishlist((s) => s.length);
  return (
    <Link href="/wishlist" className={`${iconBtn} hidden sm:inline-flex`} aria-label={n ? `Wishlist, ${n} items` : "Wishlist"}>
      <Heart className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
      <CountBadge n={n} />
    </Link>
  );
}

export function AccountLink() {
  return (
    <Link href="/account" className={`${iconBtn} hidden sm:inline-flex`} aria-label="Account">
      <UserRound className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
    </Link>
  );
}

export function CartButton() {
  const n = useCart(selectCount);
  return (
    <button
      type="button"
      className={iconBtn}
      aria-label={n ? `Shopping bag, ${n} items` : "Shopping bag, empty"}
      onClick={() => setUI({ cartOpen: true })}
    >
      <ShoppingBag className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
      <CountBadge n={n} />
    </button>
  );
}
