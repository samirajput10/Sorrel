import Link from "next/link";

import { getCategories, type Category } from "@/lib/catalog";

import { Logo } from "./logo";
import { NewsletterForm } from "./newsletter-form";

const columns = (categories: Category[]) => [
  {
    title: "Shop",
    links: [
      { href: "/shop", label: "All products" },
      ...categories.map((c) => ({ href: `/shop/${c.slug}`, label: c.name })),
      { href: "/gift-guide", label: "Gift guide" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/help/shipping-returns", label: "Shipping & returns" },
      { href: "/help/faq", label: "FAQ" },
      { href: "/help/care", label: "Care guide" },
      { href: "/contact", label: "Contact us" },
      { href: "/account", label: "My account" },
    ],
  },
  {
    title: "Sorrel",
    links: [
      { href: "/about", label: "Our story" },
      { href: "/help/privacy", label: "Privacy policy" },
      { href: "/help/terms", label: "Terms of service" },
    ],
  },
];

export async function Footer() {
  const cols = columns(await getCategories());
  return (
    <footer className="mt-auto border-t border-line bg-paper-2">
      <div className="container-x grid gap-12 py-14 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-4">
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted">
            Objects for slower days — made in small batches by independent studios across Europe and Japan.
          </p>
          <div className="mt-8 max-w-sm">
            <h2 className="text-sm font-medium">Join the newsletter</h2>
            <p className="mt-1 text-sm text-muted">New collections and studio stories, once a month. 10% off your first order.</p>
            <NewsletterForm idPrefix="footer" compact />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:col-start-6">
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="text-sm font-medium">{c.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="hover:text-ink">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-x flex flex-col gap-3 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Sorrel Home Ltd. All prices in USD.</p>
          <p>Secure checkout · Carbon-neutral shipping · 30-day returns</p>
        </div>
      </div>
    </footer>
  );
}
