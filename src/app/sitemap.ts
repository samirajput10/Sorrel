import type { MetadataRoute } from "next";

import { getCatalog, primaryImage } from "@/lib/catalog";
import { HELP_ARTICLES } from "@/lib/help";
import { absoluteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { categories, products: list } = await getCatalog();
  const now = new Date("2026-12-01");
  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/shop"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/gift-guide"), lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/about"), changeFrequency: "yearly", priority: 0.4 },
    { url: absoluteUrl("/contact"), changeFrequency: "yearly", priority: 0.3 },
  ];
  const cats: MetadataRoute.Sitemap = categories.map((c) => ({
    url: absoluteUrl(`/shop/${c.slug}`),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));
  const products: MetadataRoute.Sitemap = list.map((p) => ({
    url: absoluteUrl(`/products/${p.slug}`),
    lastModified: new Date(p.updatedAt ?? p.createdAt),
    changeFrequency: "weekly",
    priority: 0.7,
    images: p.images.length ? [absoluteUrl(primaryImage(p).src)] : undefined,
  }));
  const help: MetadataRoute.Sitemap = HELP_ARTICLES.map((a) => ({
    url: absoluteUrl(`/help/${a.slug}`),
    lastModified: new Date(a.updated),
    changeFrequency: "monthly",
    priority: 0.3,
  }));
  return [...pages, ...cats, ...products, ...help];
}
