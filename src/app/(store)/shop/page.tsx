import type { Metadata } from "next";
import { Suspense } from "react";

import { Listing } from "@/components/shop/listing";
import { Breadcrumbs } from "@/components/ui/misc";

/**
 * The unfiltered first page is prerendered as the fallback, so the product
 * grid (and the LCP image) is in the static HTML. Requests with filters swap
 * in their own results as soon as they stream.
 */
const DEFAULT_QUERY = Promise.resolve({});

export const metadata: Metadata = {
  title: "Shop all",
  description: "Shop hand-thrown ceramics, mouth-blown glassware, lighting, kitchen tools, candles and objects for the home.",
  alternates: { canonical: "/shop" },
};

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Shop" }]} />
      <header className="mb-8 mt-4 max-w-2xl md:mb-10">
        <h1 className="heading-display text-[2.2rem] leading-tight md:text-[2.75rem]">Shop all</h1>
        <p className="mt-2 text-ink-2">Everything we make, from everyday mugs to one-of-a-kind moon jars.</p>
      </header>
      <Suspense fallback={<Listing searchParams={DEFAULT_QUERY} />}>
        <Listing searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
