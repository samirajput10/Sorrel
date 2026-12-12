import Link from "next/link";

import { getCategories } from "@/lib/catalog";

import { AccountLink, CartButton, SearchButton, WishlistLink } from "./header-actions";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { ShopMenu } from "./shop-menu";

const navLink = "inline-flex h-10 items-center rounded-full px-3 text-sm font-medium hover:bg-paper-2";

export async function Header() {
  const categories = await getCategories();
  const menuCats = categories.map(({ slug, name, blurb, image }) => ({ slug, name, blurb, image }));
  return (
    <>
      <div className="bg-moss text-paper">
        <p className="container-x py-2 text-center text-xs tracking-wide">
          Free shipping <span className="hidden sm:inline">on orders </span>over $150 · 30-day returns ·{" "}
          <Link href="/help/shipping-returns" className="underline underline-offset-2">
            Details
          </Link>
        </p>
      </div>
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85">
        <div className="container-x relative flex h-16 items-center justify-between gap-4">
          <div className="flex flex-1 items-center gap-1 lg:hidden">
            <MobileMenu categories={menuCats} />
            <SearchButton />
          </div>
          <Logo className="lg:mr-6" />
          <nav aria-label="Primary" className="hidden flex-1 items-center gap-1 lg:flex">
            <ShopMenu categories={menuCats} />
            <Link href="/shop?sort=newest" className={navLink}>New</Link>
            {/* The first two categories (ordered in the admin) get a shortcut. */}
            {categories.slice(0, 2).map((c) => (
              <Link key={c.slug} href={`/shop/${c.slug}`} className={navLink}>
                {c.name}
              </Link>
            ))}
            <Link href="/gift-guide" className={navLink}>Gifts</Link>
            <Link href="/shop?sale=1" className={`${navLink} text-clay`}>Sale</Link>
          </nav>
          <div className="flex flex-1 items-center justify-end gap-0.5 lg:flex-none">
            <span className="hidden lg:inline-flex">
              <SearchButton />
            </span>
            <AccountLink />
            <WishlistLink />
            <CartButton />
          </div>
        </div>
      </header>
    </>
  );
}
