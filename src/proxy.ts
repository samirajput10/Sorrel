import { NextResponse, type NextRequest } from "next/server";

import { HELP_ARTICLES } from "@/lib/help";
import { slugIndex } from "@/lib/server/slug-index";

/**
 * 1. With Cache Components the page shell streams with a 200 before a page
 *    can call notFound(). Unknown product, category and help slugs are
 *    rejected here so they get a real 404 status (the not-found UI still
 *    renders).
 * 2. Admin pages: a cheap redirect to the sign-in page when there is no
 *    session cookie at all. This is only a convenience — every admin page,
 *    action and API route verifies the session and role on the server.
 */
const help = new Set(HELP_ARTICLES.map((a) => a.slug));

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const [, section, slug] = pathname.split("/");

  if (section === "admin") {
    const res =
      slug !== "login" && !req.cookies.has("sorrel_session")
        ? NextResponse.redirect(new URL(`/admin/login?next=${encodeURIComponent(pathname)}`, req.url))
        : NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  if (!slug) return NextResponse.next();
  let known = true;
  if (section === "help") known = help.has(slug);
  else {
    const index = await slugIndex();
    if (index) known = (section === "products" ? index.products : index.categories).has(slug);
  }
  return known ? NextResponse.next() : NextResponse.rewrite(new URL("/404", req.url), { status: 404 });
}

export const config = {
  matcher: ["/products/:slug", "/shop/:slug", "/help/:slug", "/admin", "/admin/:path*"],
};
