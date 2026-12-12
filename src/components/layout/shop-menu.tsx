"use client";

import { ChevronDown } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/components/ui/cn";

import { OnNavigate } from "./on-navigate";

interface MenuCategory {
  slug: string;
  name: string;
  blurb: string;
  image: string;
}

/** Desktop mega menu: opens on hover or click, closes on Escape, outside click and navigation. */
export function ShopMenu({ categories }: { categories: MenuCategory[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const enter = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), 80);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 160);
  };

  return (
    <div ref={ref} onPointerEnter={(e) => e.pointerType === "mouse" && enter()} onPointerLeave={(e) => e.pointerType === "mouse" && leave()}>
      <OnNavigate onNavigate={close} />
      <button
        type="button"
        aria-expanded={open}
        aria-controls="shop-menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-sm font-medium hover:bg-paper-2"
      >
        Shop
        <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div
        id="shop-menu"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-line bg-paper shadow-[0_24px_40px_-24px_rgb(28_27_25/0.25)]"
      >
        <div className="container-x grid animate-fade-in grid-cols-12 gap-8 py-8">
          <div className="col-span-3">
            <p className="eyebrow mb-4">Shop</p>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/shop" className="font-medium hover:underline underline-offset-4">All products</Link></li>
              <li><Link href="/shop?sort=newest" className="hover:underline underline-offset-4">New arrivals</Link></li>
              <li><Link href="/shop?sort=best-selling" className="hover:underline underline-offset-4">Best sellers</Link></li>
              <li><Link href="/shop?sale=1" className="text-clay hover:underline underline-offset-4">Sale</Link></li>
              <li><Link href="/gift-guide" className="hover:underline underline-offset-4">Gifts under $75</Link></li>
            </ul>
          </div>
          <ul className="col-span-9 grid grid-cols-6 gap-4">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/shop/${c.slug}`} className="group block">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-stone">
                    {open && (
                      <Image src={c.image} alt="" fill sizes="160px" quality={70} className="object-cover transition-transform duration-500 group-hover:scale-105" />
                    )}
                  </div>
                  <p className="mt-2 text-sm font-medium">{c.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
