"use client";

import Image from "next/image";
import Link from "next/link";

import { SectionHeading } from "@/components/ui/misc";
import { Price } from "@/components/ui/price";
import { useProductIndex } from "@/lib/client/catalog-index";
import { useRecent } from "@/lib/client/recent";
import { useHydrated } from "@/lib/client/store";

/** Horizontal rail of recently viewed products (from localStorage). */
export function RecentlyViewed({ exclude, title = "Recently viewed" }: { exclude?: string; title?: string }) {
  const hydrated = useHydrated();
  const slugs = useRecent((s) => s);
  const visible = hydrated ? slugs.filter((s) => s !== exclude).slice(0, 6) : [];
  const index = useProductIndex(visible.length > 0);
  if (!visible.length) return null;
  const items =
    index.status === "ready" ? visible.map((s) => index.items.find((p) => p.slug === s)).filter((p) => p !== undefined) : null;
  if (index.status === "error") return null;

  return (
    <section aria-labelledby="recent-title" className="mt-20">
      <SectionHeading id="recent-title" title={title} />
      <ul className="no-scrollbar relative -mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-6">
        {(items ?? visible.map(() => null)).map((p, i) =>
          p ? (
            <li key={p.slug} className="w-[40%] shrink-0 snap-start sm:w-auto">
              <Link href={`/products/${p.slug}`} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-photo">
                  <Image src={p.image} alt={p.name} fill sizes="(min-width: 1024px) 15vw, (min-width: 640px) 30vw, 40vw" quality={70} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                </div>
                <p className="mt-2 truncate text-sm font-medium group-hover:underline underline-offset-4">{p.name}</p>
                <Price price={p.price} compareAt={p.compareAtPrice} size="sm" />
              </Link>
            </li>
          ) : (
            <li key={i} className="w-[40%] shrink-0 sm:w-auto" aria-hidden="true">
              <div className="skeleton aspect-[4/5] rounded-md" />
              <div className="skeleton mt-2 h-4 w-2/3" />
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
