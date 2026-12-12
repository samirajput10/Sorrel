import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/product/product-card";
import { ProductExperience } from "@/components/product/product-experience";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { Breadcrumbs, SectionHeading } from "@/components/ui/misc";
import { Stars } from "@/components/ui/rating";
import {
  categoryNames,
  defaultVariant,
  getAllProducts,
  getProduct,
  getRelated,
  hasColorChoice,
  primaryImage,
  productImages,
  variantPrice,
  variantStock,
} from "@/lib/catalog";
import { getReviews, ratingBreakdown } from "@/lib/catalog/reviews";
import { formatDate } from "@/lib/format";
import { absoluteUrl, site } from "@/lib/site";

/**
 * Known slugs are prerendered at build time. Slugs added later in the admin
 * (new products/categories) render on their first request and are then cached,
 * so the route may block instead of streaming a fallback shell.
 */
export const instant = false;

export async function generateStaticParams() {
  return (await getAllProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) return {};
  const image = primaryImage(p);
  const description = `${p.tagline}. ${p.description.split(". ")[0]}.`;
  return {
    title: p.name,
    description,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: {
      type: "website",
      title: `${p.name} | ${site.name}`,
      description,
      images: [{ url: image.src, width: p.images[0]?.width ?? 880, height: p.images[0]?.height ?? 1100, alt: image.alt }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const initial = defaultVariant(product);
  const imagesByColor = Object.fromEntries(product.colors.map((c) => [c.id, productImages(product, c.id)]));
  const reviews = getReviews(product, 3);
  const breakdown = ratingBreakdown(product);
  const [related, categoryName] = await Promise.all([getRelated(product, 4), categoryNames()]);
  const cat = categoryName(product.category);
  const hasReviews = product.reviewCount > 0;

  const variants = product.colors.flatMap((c) =>
    product.sizes?.length ? product.sizes.map((s) => ({ c, s })) : [{ c, s: undefined as undefined | { id: string; name: string } }],
  );
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.description,
      sku: product.sku,
      brand: { "@type": "Brand", name: product.brand || site.name },
      category: cat,
      material: product.materials,
      image: product.images.map((i) => absoluteUrl(i.url)),
      ...(hasReviews ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount } } : {}),
      review: reviews.map((r) => ({
        "@type": "Review",
        author: { "@type": "Person", name: r.author },
        datePublished: r.date,
        name: r.title,
        reviewBody: r.body,
        reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
      })),
      offers: variants.map(({ c, s }) => ({
        "@type": "Offer",
        url: absoluteUrl(`/products/${product.slug}`),
        priceCurrency: "USD",
        price: (variantPrice(product, s?.id) / 100).toFixed(2),
        availability: variantStock(product, c.id, s?.id) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        name: [hasColorChoice(product) ? c.name : null, s?.name].filter(Boolean).join(" / ") || product.name,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: cat, item: absoluteUrl(`/shop/${product.category}`) },
        { "@type": "ListItem", position: 3, name: product.name, item: absoluteUrl(`/products/${product.slug}`) },
      ],
    },
  ];

  const sections = [
    { title: "Description", body: <p>{product.description}</p>, open: true },
    {
      title: "Details & dimensions",
      body: (
        <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2">
          {product.materials && (
            <>
              <dt className="text-muted">Materials</dt>
              <dd>{product.materials}</dd>
            </>
          )}
          {product.dimensions && (
            <>
              <dt className="text-muted">Dimensions</dt>
              <dd>{product.dimensions}</dd>
            </>
          )}
          <dt className="text-muted">Product code</dt>
          <dd className="uppercase">{product.sku}</dd>
        </dl>
      ),
    },
    ...(product.care ? [{ title: "Care", body: <p>{product.care}</p> }] : []),
    {
      title: "Shipping & returns",
      body: (
        <p>
          Orders ship within 1–2 business days. Standard delivery takes 3–5 business days and is free over $150; express delivery takes 1–2 business days.
          Return unused items within 30 days for a full refund.
        </p>
      ),
    },
  ];

  return (
    <div className="container-x pb-24 pt-5 md:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Home", href: "/" },
          { label: cat, href: `/shop/${product.category}` },
          { label: product.name },
        ]}
      />

      <ProductExperience
        product={{
          slug: product.slug,
          name: product.name,
          categoryName: cat,
          tagline: product.tagline,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          rating: product.rating,
          reviewCount: product.reviewCount,
          colors: product.colors,
          sizes: product.sizes,
          stock: product.stock,
          imagesByColor,
          initialColor: initial.colorId,
          initialSize: initial.sizeId,
        }}
      />

      {/* Details */}
      <section className="mt-16 grid gap-10 border-t border-line pt-12 lg:mt-20 lg:grid-cols-12" aria-labelledby="details-title">
        <div className="lg:col-span-4">
          <h2 id="details-title" className="heading-display text-[1.75rem] leading-tight">
            The details
          </h2>
          <ul className="mt-5 space-y-2.5 text-sm text-ink-2">
            {product.highlights.length === 0 && <p className="mt-5 text-sm text-ink-2">{product.tagline}</p>}
          {product.highlights.map((h) => (
              <li key={h} className="flex gap-3">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                {h}
              </li>
            ))}
          </ul>
        </div>
        <div className="divide-y divide-line border-y border-line lg:col-span-7 lg:col-start-6">
          {sections.map((s) => (
            <details key={s.title} open={s.open} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[0.95rem] font-medium [&::-webkit-details-marker]:hidden">
                {s.title}
                <span className="relative h-3 w-3" aria-hidden="true">
                  <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ink" />
                  <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink transition-transform duration-200 group-open:scale-y-0" />
                </span>
              </summary>
              <div className="pb-5 text-sm leading-relaxed text-ink-2">{s.body}</div>
            </details>
          ))}
        </div>
      </section>

      {/* Reviews */}
      <section id="reviews" className="mt-16 scroll-mt-24 border-t border-line pt-12 lg:mt-20" aria-labelledby="reviews-title">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 id="reviews-title" className="heading-display text-[1.75rem] leading-tight">
              Customer reviews
            </h2>
            {!hasReviews && <p className="mt-5 text-sm text-muted">No reviews yet. Bought this piece? We&apos;ll ask for your thoughts after delivery.</p>}
            {hasReviews && (
            <>
            <div className="mt-5 flex items-center gap-3">
              <span className="heading-display text-5xl">{product.rating.toFixed(1)}</span>
              <div>
                <Stars value={product.rating} size={16} />
                <p className="mt-1 text-sm text-muted">Based on {product.reviewCount.toLocaleString("en-US")} reviews</p>
              </div>
            </div>
            <dl className="mt-6 space-y-2">
              {breakdown.map((b) => (
                <div key={b.stars} className="flex items-center gap-3 text-xs">
                  <dt className="w-12 shrink-0 text-muted">{b.stars} stars</dt>
                  <dd className="flex flex-1 items-center gap-3">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone">
                      <span className="block h-full rounded-full bg-star" style={{ width: `${(b.count / product.reviewCount) * 100}%` }} />
                    </span>
                    <span className="w-9 text-right tabular-nums text-muted">{b.count}</span>
                  </dd>
                </div>
              ))}
            </dl>
            </>
            )}
          </div>
          <ul className="divide-y divide-line lg:col-span-7 lg:col-start-6">
            {reviews.map((r) => (
              <li key={r.id} className="py-6 first:pt-0">
                <div className="flex items-center justify-between gap-4">
                  <Stars value={r.rating} />
                  <time dateTime={r.date} className="text-xs text-muted">
                    {formatDate(r.date)}
                  </time>
                </div>
                <h3 className="mt-3 font-medium">{r.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{r.body}</p>
                <p className="mt-3 text-xs text-muted">
                  {r.author} · {r.location} · <span className="text-success">Verified buyer</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Related */}
      <section className="mt-16 border-t border-line pt-12 lg:mt-20" aria-labelledby="related-title">
        <SectionHeading id="related-title" title="You may also like" />
        <ul className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 lg:grid-cols-4">
          {related.map((p) => (
            <li key={p.slug}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      </section>

      <RecentlyViewed exclude={product.slug} />
    </div>
  );
}
