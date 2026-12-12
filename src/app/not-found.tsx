import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { Overlays } from "@/components/layout/overlays";
import { LinkButton } from "@/components/ui/button";
import { getCategories } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

/** Rendered for unknown URLs (outside any layout but the root), so it brings the storefront chrome. */
export default async function NotFound() {
  const categories = await getCategories();
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
    <div className="container-x flex flex-col items-center py-24 text-center md:py-32">
      <p className="eyebrow mb-3">Error 404</p>
      <h1 className="heading-display text-[2.4rem] leading-tight md:text-[3rem]">We couldn&apos;t find that page</h1>
      <p className="mt-3 max-w-md text-muted">
        The link may be out of date, or the piece may have sold out for good. Try one of these instead.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <LinkButton href="/shop">Shop everything</LinkButton>
        <LinkButton href="/" variant="outline">
          Back to home
        </LinkButton>
      </div>
      <nav aria-label="Categories" className="mt-12">
        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link href={`/shop/${c.slug}`} className="link-underline text-ink-2">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
      </main>
      <Footer />
      <Overlays />
    </>
  );
}
