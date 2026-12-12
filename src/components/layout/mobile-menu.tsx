"use client";

import { ChevronRight, Menu } from "lucide-react";
import Link from "next/link";

import { Sheet } from "@/components/ui/sheet";

import { OnNavigate } from "./on-navigate";
import { setUI, useUI } from "@/lib/client/ui";

const closeMenu = () => setUI({ menuOpen: false });

export function MobileMenu({ categories }: { categories: { slug: string; name: string }[] }) {
  const open = useUI((s) => s.menuOpen);
  const close = () => setUI({ menuOpen: false });
  const row = "flex items-center justify-between py-3.5 text-[0.95rem]";

  return (
    <>
      <OnNavigate onNavigate={closeMenu} />
      <button
        type="button"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper-2 lg:hidden"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setUI({ menuOpen: true })}
      >
        <Menu className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
      </button>
      <Sheet open={open} onClose={close} side="left" title="Menu" titleId="mobile-menu-title">
        <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-5 pb-8">
          <p className="eyebrow mt-5 mb-1">Shop by category</p>
          <ul className="divide-y divide-line">
            <li><Link href="/shop" onClick={close} className={row}>All products <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" /></Link></li>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/shop/${c.slug}`} onClick={close} className={row}>
                  {c.name} <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="eyebrow mt-8 mb-1">Discover</p>
          <ul className="divide-y divide-line">
            <li><Link href="/shop?sort=newest" onClick={close} className={row}>New arrivals</Link></li>
            <li><Link href="/shop?sort=best-selling" onClick={close} className={row}>Best sellers</Link></li>
            <li><Link href="/shop?sale=1" onClick={close} className={`${row} text-clay`}>Sale</Link></li>
            <li><Link href="/gift-guide" onClick={close} className={row}>Gift guide</Link></li>
            <li><Link href="/about" onClick={close} className={row}>Our story</Link></li>
          </ul>
          <p className="eyebrow mt-8 mb-1">Account</p>
          <ul className="divide-y divide-line">
            <li><Link href="/account" onClick={close} className={row}>My account</Link></li>
            <li><Link href="/wishlist" onClick={close} className={row}>Wishlist</Link></li>
            <li><Link href="/help/shipping-returns" onClick={close} className={row}>Shipping & returns</Link></li>
            <li><Link href="/contact" onClick={close} className={row}>Contact us</Link></li>
          </ul>
        </nav>
      </Sheet>
    </>
  );
}
