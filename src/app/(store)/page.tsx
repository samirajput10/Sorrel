import { ArrowRight, Hand, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { NewsletterForm } from "@/components/layout/newsletter-form";
import { ProductGrid } from "@/components/product/product-card";
import { LinkButton } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/misc";
import { Price } from "@/components/ui/price";
import { Stars } from "@/components/ui/rating";
import { categoryCounts, getBestsellers, getCatalog, getNewArrivals, primaryImage } from "@/lib/catalog";
import { absoluteUrl, site } from "@/lib/site";

const testimonials = [
  {
    quote: "The Halo lamp changed how our bedroom feels in the evening. It looks like something you'd find in a design hotel.",
    name: "Claire B.",
    location: "Minneapolis",
    product: "halo-table-lamp",
  },
  {
    quote: "I've bought mugs from everywhere. These are the ones everyone reaches for first — the handle is perfect.",
    name: "Marcus T.",
    location: "Brooklyn",
    product: "daily-mug-set",
  },
  {
    quote: "Packaged beautifully with zero plastic, arrived in two days, and the candle smells even better than described.",
    name: "Isla N.",
    location: "Nashville",
    product: "fig-cedar-candle",
  },
];

const values = [
  { icon: Truck, title: "Free shipping over $150", body: "Carbon-neutral delivery in 3–5 days." },
  { icon: RotateCcw, title: "30-day returns", body: "Changed your mind? Send it back for free." },
  { icon: Hand, title: "Made by hand", body: "Small batches from independent studios." },
  { icon: ShieldCheck, title: "Secure checkout", body: "Encrypted payments, no stored card data." },
];

export default async function HomePage() {
  const [{ categories, products }, counts, bestsellers, arrivals] = await Promise.all([
    getCatalog(),
    categoryCounts(),
    getBestsellers(4),
    getNewArrivals(4),
  ]);
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  // Editorial picks; any that are unpublished in the admin simply drop out.
  const tableLook = ["clear-carafe", "lowball-tumblers", "serving-tray"].flatMap((s) => bySlug.get(s) ?? []);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: site.name,
    url: site.url,
    logo: absoluteUrl("/icon.svg"),
    potentialAction: {
      "@type": "SearchAction",
      target: `${site.url}/shop?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="container-x pt-6 md:pt-10" aria-labelledby="hero-title">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5 lg:py-10">
            <p className="eyebrow">The Winter Edit · 2026</p>
            <h1 id="hero-title" className="heading-display mt-4 text-[2.6rem] leading-[1.04] sm:text-5xl lg:text-[3.75rem]">
              Objects for slower&nbsp;days
            </h1>
            <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-ink-2">
              Hand-thrown ceramics, mouth-blown glass and warm evening light — made in small batches by independent studios.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/shop" size="lg">
                Shop the edit
              </LinkButton>
              <LinkButton href="/shop/ceramics" size="lg" variant="outline">
                Explore ceramics
              </LinkButton>
            </div>
            <p className="mt-8 flex items-center gap-2 text-sm text-muted">
              <Stars value={4.8} />
              <span>
                <strong className="font-medium text-ink">4.8/5</strong> from 4,300+ reviews
              </span>
            </p>
          </div>
          <div className="lg:col-span-7">
            <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-photo sm:aspect-[3/2]">
              <Image
                src="/images/scenes/hero.jpg"
                alt="Sand-glazed Alma vase, fluted Ridge vase, Orbit bud vase, brass taper holders and a moon jar on plaster plinths in afternoon window light"
                fill
                preload
                quality={80}
                sizes="(min-width: 1440px) 800px, (min-width: 1024px) 56vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container-x mt-20 md:mt-28" aria-labelledby="cats-title">
        <SectionHeading
          id="cats-title"
          eyebrow="Browse"
          title="Shop by category"
          action={
            <Link href="/shop" className="hidden items-center gap-1.5 text-sm font-medium hover:underline underline-offset-4 sm:inline-flex">
              All products <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <ul className="no-scrollbar relative -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-6">
          {categories.map((c) => (
            <li key={c.slug} className="w-[42%] shrink-0 snap-start sm:w-auto">
              <Link href={`/shop/${c.slug}`} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-stone">
                  <Image
                    src={c.image || "/images/placeholder.svg"}
                    alt=""
                    fill
                    quality={70}
                    sizes="(min-width: 1024px) 16vw, (min-width: 640px) 31vw, 42vw"
                    className="object-cover transition-transform duration-700 ease-out-soft group-hover:scale-[1.04]"
                  />
                </div>
                <h3 className="mt-3 text-[0.95rem] font-medium group-hover:underline underline-offset-4">{c.name}</h3>
                <p className="text-xs text-muted">
                  {counts[c.slug] ?? 0} {counts[c.slug] === 1 ? "product" : "products"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Best sellers */}
      <section className="container-x mt-20 md:mt-28" aria-labelledby="best-title">
        <SectionHeading
          id="best-title"
          eyebrow="Most loved"
          title="Best sellers"
          action={
            <Link href="/shop?sort=best-selling" className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline underline-offset-4">
              View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <ProductGrid products={bestsellers} className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 lg:grid-cols-4" />
      </section>

      {/* Promo banner */}
      <section className="container-x mt-20 md:mt-28" aria-labelledby="promo-title">
        <div className="grid overflow-hidden rounded-lg bg-moss text-paper md:grid-cols-2">
          <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[440px]">
            <Image
              src="/images/scenes/lighting.jpg"
              alt="Halo table lamp, Mushroom lamp and a brass Dome pendant glowing in a dark room"
              fill
              quality={75}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col justify-center p-8 md:p-12 lg:p-16">
            <p className="text-[0.72rem] font-medium uppercase tracking-[0.16em] text-paper/75">Limited time · ends Dec 31</p>
            <h2 id="promo-title" className="heading-display mt-3 text-[2rem] leading-tight !text-paper md:text-[2.5rem]">
              The Lighting Edit
            </h2>
            <p className="mt-4 max-w-sm text-paper/85">
              Warm, dimmable lamps for long evenings — with up to 20% off the Mushroom lamp and Dome pendant.
            </p>
            <div className="mt-8">
              <LinkButton href="/shop/lighting" variant="light" size="lg">
                Shop lighting
              </LinkButton>
            </div>
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <section className="container-x mt-20 md:mt-28" aria-labelledby="new-title">
        <SectionHeading
          id="new-title"
          eyebrow="Just landed"
          title="New arrivals"
          action={
            <Link href="/shop?sort=newest" className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline underline-offset-4">
              View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <ProductGrid products={arrivals} className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 lg:grid-cols-4" />
      </section>

      {/* Shop the look */}
      <section className="container-x mt-20 md:mt-28" aria-labelledby="look-title">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
          <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-stone lg:col-span-7">
            <Image
              src="/images/scenes/table.jpg"
              alt="Night carafe, amber tumblers on an ash tray, a moss pitcher and speckled bowls on an oak table"
              fill
              quality={75}
              sizes="(min-width: 1024px) 58vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="lg:col-span-5">
            <p className="eyebrow">Shop the look</p>
            <h2 id="look-title" className="heading-display mt-3 text-[2rem] leading-tight md:text-[2.4rem]">
              Set a slower table
            </h2>
            <p className="mt-4 max-w-md text-ink-2">
              Mouth-blown glass, a carved ash tray and a pitcher with a hand-pulled spout. Pieces that make an ordinary dinner feel like an occasion.
            </p>
            <ul className="mt-8 divide-y divide-line border-y border-line">
              {tableLook.map((p) => (
                <li key={p.slug}>
                  <Link href={`/products/${p.slug}`} className="group flex items-center gap-4 py-3">
                    <span className="relative h-16 w-13 shrink-0 overflow-hidden rounded-sm bg-photo">
                      <Image src={primaryImage(p).src} alt="" fill sizes="52px" quality={70} className="object-cover" />
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm font-medium group-hover:underline underline-offset-4">{p.name}</span>
                      <span className="block text-xs text-muted">{p.tagline}</span>
                    </span>
                    <Price price={p.price} compareAt={p.compareAtPrice} size="sm" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="mt-20 border-y border-line bg-paper-2 md:mt-28" aria-label="Why shop with us">
        <ul className="container-x grid grid-cols-2 gap-x-6 gap-y-8 py-10 lg:grid-cols-4">
          {values.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex flex-col gap-2 sm:flex-row sm:gap-4">
              <Icon className="h-6 w-6 shrink-0 text-moss" strokeWidth={1.5} aria-hidden="true" />
              <div>
                <h3 className="text-sm font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Testimonials */}
      <section className="container-x mt-20 md:mt-28" aria-labelledby="reviews-title">
        <SectionHeading id="reviews-title" eyebrow="Reviews" title="Loved in 40,000 homes" />
        <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
          {testimonials.map((t) => {
            const p = bySlug.get(t.product);
            return (
              <li key={t.name} className="flex flex-col rounded-lg border border-line bg-white/60 p-6 md:p-7">
                <Stars value={5} />
                <blockquote className="mt-4 flex-1">
                  <p className="font-display text-[1.15rem] leading-snug text-ink" style={{ fontVariationSettings: '"opsz" 24' }}>
                    “{t.quote}”
                  </p>
                </blockquote>
                <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
                  <p className="text-sm">
                    <span className="font-medium">{t.name}</span>
                    <span className="text-muted"> · {t.location}</span>
                  </p>
                  {p && (
                    <Link href={`/products/${p.slug}`} className="truncate text-xs text-muted underline underline-offset-4 hover:text-ink">
                      {p.name}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Newsletter */}
      <section className="container-x mb-20 mt-20 md:mb-28 md:mt-28" aria-labelledby="news-title">
        <div className="rounded-lg bg-ink px-6 py-12 text-paper md:px-16 md:py-16">
          <div className="mx-auto max-w-xl text-center">
            <h2 id="news-title" className="heading-display text-[2rem] leading-tight !text-paper md:text-[2.4rem]">
              10% off your first order
            </h2>
            <p className="mt-3 text-paper/80">
              Join our monthly letter for new collections, studio visits and early access to limited runs.
            </p>
            <div className="mx-auto max-w-md text-left">
              <NewsletterForm idPrefix="home" dark />
            </div>
            <p className="mt-4 text-xs text-paper/60">No spam. Unsubscribe with one click.</p>
          </div>
        </div>
      </section>
    </>
  );
}
