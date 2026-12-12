import { storage } from "@/lib/server/data/media";

/**
 * Serves images uploaded in the admin. File names are content hashes, so a
 * URL's bytes never change and can be cached forever.
 */
export async function GET(_req: Request, { params }: RouteContext<"/media/[...key]">) {
  const { key } = await params;
  const k = key.join("/");
  const data = await storage().get(k);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": k.endsWith(".png") ? "image/png" : "image/webp",
      "Content-Length": String(data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
