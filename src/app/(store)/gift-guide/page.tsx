import type { Metadata } from "next";
import Link from "next/link";

import { ProductGrid } from "@/components/product/product-card";
import { Breadcrumbs, SectionHeading } from "@/components/ui/misc";
import { getAllProducts, isInStock, type Product } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Gift guide",
  description: "Thoughtful gifts from Sorrel, sorted by budget: hand-thrown ceramics, glassware, candles and lighting from $28.",
  alternates: { canonical: "/gift-guide" },
};

const BANDS: { id: string; title: string; eyebrow: string; blurb: string; test: (p: Product) => boolean }[] = [
  {
    id: "under-50",
    eyebrow: "Under $50",
    title: "Small, well-made things",
    blurb: "Stocking fillers and thank-yous that still feel considered.",
    test: (p) => p.price < 5000,
  },
  {
    id: "50-100",
    eyebrow: "$50 – $100",
    title: "For the host",
    blurb: "Serveware, glass and scent for people who love a full table.",
    test: (p) => p.price >= 5000 && p.price <= 10000,
  },
  {
    id: "over-100",
    eyebrow: "$100 and up",
    title: "Pieces to keep",
    blurb: "Lighting and statement objects made to be handed down.",
    test: (p) => p.price > 10000,
  },
];

function byRating(a: Product, b: Product) {
  return b.rating * Math.log10(b.reviewCount + 10) - a.rating * Math.log10(a.reviewCount + 10);
}

export default async function GiftGuidePage() {
  const all = (await getAllProducts()).filter(isInStock);
  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Gift guide" }]} />
      <header className="mb-12 mt-6 max-w-2xl md:mb-16">
        <h1 className="heading-display text-[2.4rem] leading-[1.05] md:text-[3.2rem]">The gift guide</h1>
        <p className="mt-4 text-lg text-ink-2">
          Our favourite pieces to give, sorted by budget. Every order ships gift-wrapped on request, with prices left off the
          packing slip.
        </p>
        <nav aria-label="Gift budgets" className="mt-6 flex flex-wrap gap-2">
          {BANDS.map((b) => (
            <Link
              key={b.id}
              href={`#${b.id}`}
              className="rounded-full border border-line-strong px-4 py-2 text-sm font-medium transition-colors hover:border-ink hover:bg-ink hover:text-paper"
            >
              {b.eyebrow}
            </Link>
          ))}
        </nav>
      </header>
      <div className="space-y-20">
        {BANDS.map((b) => {
          const items = all.filter(b.test).sort(byRating).slice(0, 8);
          return (
            <section key={b.id} id={b.id} aria-labelledby={`${b.id}-title`} className="scroll-mt-28">
              <SectionHeading id={`${b.id}-title`} eyebrow={b.eyebrow} title={b.title} />
              <p className="-mt-3 mb-8 max-w-lg text-muted md:-mt-5">{b.blurb}</p>
              <ProductGrid products={items} className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 lg:grid-cols-4" />
            </section>
          );
        })}
      </div>
    </div>
  );
}
