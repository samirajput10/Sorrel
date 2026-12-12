import { productSummaries } from "@/lib/catalog";

/** Static product index (prerendered at build) for client-side search, wishlist and recently viewed. */
export async function GET() {
  return Response.json(await productSummaries());
}
