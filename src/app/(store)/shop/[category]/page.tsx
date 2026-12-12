import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Listing } from "@/components/shop/listing";
import { Breadcrumbs } from "@/components/ui/misc";
import { getCategories, getCategory } from "@/lib/catalog";

/**
 * Known slugs are prerendered at build time. Slugs added later in the admin
 * (new products/categories) render on their first request and are then cached,
 * so the route may block instead of streaming a fallback shell.
 */
export const instant = false;

/** The unfiltered first page is prerendered as the fallback (see /shop). */
const DEFAULT_QUERY = Promise.resolve({});

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[category]">): Promise<Metadata> {
  const { category } = await params;
  const c = await getCategory(category);
  if (!c) return {};
  return {
    title: c.name,
    description: c.description,
    alternates: { canonical: `/shop/${c.slug}` },
    openGraph: { title: `${c.name} | Sorrel`, description: c.description, images: c.image ? [{ url: c.image, alt: c.name }] : undefined },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/shop/[category]">) {
  const { category } = await params;
  const c = await getCategory(category);
  if (!c) notFound();
  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Shop", href: "/shop" }, { label: c.name }]} />
      <header className="mb-8 mt-4 flex items-center gap-6 md:mb-10">
        <div className="relative hidden h-24 w-20 shrink-0 overflow-hidden rounded-md bg-stone sm:block">
          <Image src={c.image || "/images/placeholder.svg"} alt="" fill sizes="80px" quality={70} className="object-cover" preload />
        </div>
        <div className="max-w-2xl">
          <h1 className="heading-display text-[2.2rem] leading-tight md:text-[2.75rem]">{c.name}</h1>
          <p className="mt-2 text-ink-2">{c.description}</p>
        </div>
      </header>
      <Suspense fallback={<Listing searchParams={DEFAULT_QUERY} category={c.slug} />}>
        <Listing searchParams={searchParams} category={c.slug} />
      </Suspense>
    </div>
  );
}
