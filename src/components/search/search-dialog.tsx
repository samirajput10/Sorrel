"use client";

import { ArrowRight, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useId, useMemo, useState } from "react";

import { cn } from "@/components/ui/cn";
import { Sheet } from "@/components/ui/sheet";
import { useProductIndex } from "@/lib/client/catalog-index";
import { setUI, useUI } from "@/lib/client/ui";
import type { ProductSummary } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/format";

const POPULAR = ["Vase", "Candle", "Lamp", "Mug", "Glass", "Marble"];

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function match(items: ProductSummary[], q: string): ProductSummary[] {
  const terms = norm(q).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return items
    .map((p) => {
      const name = norm(p.name);
      const hay = `${name} ${norm(p.categoryName)}`;
      let score = 0;
      for (const t of terms) {
        const stem = t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
        if (name.split(/\s+/).some((w) => w.startsWith(stem))) score += 3;
        else if (hay.includes(stem)) score += 1;
        else return null;
      }
      return { p, score };
    })
    .filter((x): x is { p: ProductSummary; score: number } => !!x)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.p);
}

export default function SearchDialog() {
  const open = useUI((s) => s.searchOpen);
  const index = useProductIndex(open);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const deferred = useDeferredValue(q);
  const listId = useId();
  const close = () => {
    setUI({ searchOpen: false });
    setActive(-1);
  };

  const results = useMemo(() => (index.status === "ready" ? match(index.items, deferred) : []), [index, deferred]);

  const submit = (term: string) => {
    const t = term.trim();
    close();
    router.push(t ? `/shop?q=${encodeURIComponent(t)}` : "/shop");
  };

  return (
    <Sheet open={open} onClose={close} side="top" title="Search" titleId="search-title" hideTitle className="max-h-[85dvh]">
      <div className="container-x py-5 sm:py-8">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (active >= 0 && results[active]) {
              close();
              router.push(`/products/${results[active].slug}`);
            } else submit(q);
          }}
          className="flex items-center gap-3 border-b-2 border-ink pb-3"
        >
          <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          <input
            autoFocus
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(results.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(-1, a - 1));
              }
            }}
            placeholder="Search vases, candles, lamps…"
            aria-label="Search products"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            className="h-11 min-w-0 flex-1 bg-transparent text-lg placeholder:text-muted focus:outline-none sm:text-2xl [&::-webkit-search-cancel-button]:hidden"
          />
          <button type="button" onClick={close} className="shrink-0 text-sm text-muted underline underline-offset-4 hover:text-ink">
            Cancel
          </button>
        </form>

        <div className="mt-6 min-h-24">
          {!q.trim() ? (
            <div>
              <p className="eyebrow mb-3">Popular searches</p>
              <ul className="flex flex-wrap gap-2">
                {POPULAR.map((t) => (
                  <li key={t}>
                    <button type="button" onClick={() => submit(t)} className="rounded-full border border-line-strong px-4 py-2 text-sm hover:border-ink">
                      {t}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : index.status === "loading" ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
              {Array.from({ length: 3 }, (_, i) => (
                <li key={i} className="flex items-center gap-3">
                  <div className="skeleton h-16 w-13 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3.5 w-2/3" />
                    <div className="skeleton h-3 w-1/3" />
                  </div>
                </li>
              ))}
            </ul>
          ) : index.status === "error" ? (
            <p className="text-sm text-muted">
              Suggestions are unavailable right now. Press Enter to search the full catalogue.
            </p>
          ) : results.length === 0 ? (
            <p className="text-sm text-muted" role="status">
              No matches for “{deferred}”. Try a different word, or{" "}
              <Link href="/shop" onClick={close} className="link-underline text-ink">
                browse everything
              </Link>
              .
            </p>
          ) : (
            <>
              <p className="sr-only" role="status">
                {results.length} suggestions
              </p>
              <ul id={listId} role="listbox" aria-label="Product suggestions" className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((p, i) => (
                  <li key={p.slug} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                    <Link
                      href={`/products/${p.slug}`}
                      onClick={close}
                      tabIndex={-1}
                      className={cn("flex items-center gap-3 rounded-md p-1.5 transition-colors hover:bg-paper-2", i === active && "bg-paper-2")}
                    >
                      <span className="relative h-16 w-13 shrink-0 overflow-hidden rounded-sm bg-photo">
                        <Image src={p.image} alt="" fill sizes="52px" quality={70} className="object-cover" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block text-xs text-muted">
                          {p.categoryName} · {formatPrice(p.price)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => submit(q)} className="mt-6 inline-flex items-center gap-2 text-sm font-medium hover:underline underline-offset-4">
                See all results for “{q.trim()}” <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    </Sheet>
  );
}
