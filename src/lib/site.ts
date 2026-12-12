export const site = {
  name: "Sorrel",
  tagline: "Objects for slower days",
  description:
    "Sorrel makes hand-thrown ceramics, mouth-blown glass, warm lighting and quiet objects for the home — made in small batches by independent studios.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  email: "hello@sorrel.example",
  locale: "en_US",
} as const;

export function absoluteUrl(path = "/"): string {
  return `${site.url}${path.startsWith("/") ? path : `/${path}`}`;
}
