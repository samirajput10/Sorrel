import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { getHelpArticle, HELP_ARTICLES } from "@/lib/help";

/**
 * Known slugs are prerendered at build time. Slugs added later in the admin
 * (new products/categories) render on their first request and are then cached,
 * so the route may block instead of streaming a fallback shell.
 */
export const instant = false;

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const article = getHelpArticle((await params).slug);
  if (!article) return {};
  return {
    title: article.title,
    description: article.description,
    alternates: { canonical: `/help/${article.slug}` },
  };
}

export default async function HelpPage({ params }: PageProps<"/help/[slug]">) {
  const article = getHelpArticle((await params).slug);
  if (!article) notFound();

  const jsonLd = article.faq
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: article.sections.map((s) => ({
          "@type": "Question",
          name: s.heading,
          acceptedAnswer: { "@type": "Answer", text: s.body.join(" ") },
        })),
      }
    : null;

  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Help" }, { label: article.title }]} />
      <div className="mt-6 grid gap-12 lg:grid-cols-12">
        <nav aria-label="Help topics" className="order-last lg:order-first lg:col-span-3">
          <h2 className="eyebrow mb-3">Help</h2>
          <ul className="space-y-1 text-sm">
            {HELP_ARTICLES.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/help/${a.slug}`}
                  aria-current={a.slug === article.slug ? "page" : undefined}
                  className="block rounded-sm py-1.5 text-muted transition-colors hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink"
                >
                  {a.title}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/contact" className="block rounded-sm py-1.5 text-muted transition-colors hover:text-ink">
                Contact us
              </Link>
            </li>
          </ul>
        </nav>
        <article className="max-w-2xl lg:col-span-8 lg:col-start-5">
          <h1 className="heading-display text-[2.2rem] leading-tight md:text-[2.75rem]">{article.title}</h1>
          <p className="mt-2 text-sm text-muted">Last updated {formatDate(article.updated)}</p>
          <div className="mt-10 space-y-10">
            {article.sections.map((s) => (
              <section key={s.heading}>
                <h2 className="mb-3 text-lg font-medium">{s.heading}</h2>
                <div className="space-y-3 leading-relaxed text-ink-2">
                  {s.body.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </article>
      </div>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      )}
    </div>
  );
}
