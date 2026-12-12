import type { CategorySlug, Product, Review } from "./types";

type ReviewSeed = Omit<Review, "id">;

/*
 * Representative customer reviews per category. A product shows a stable,
 * deterministic selection from its category pool so pages are cacheable.
 */
const pool: Record<CategorySlug, ReviewSeed[]> = {
  ceramics: [
    { author: "Hannah L.", location: "Portland, OR", rating: 5, title: "Even better in person", body: "The glaze has so much depth — it shifts from cream to almost grey depending on the light. Packed incredibly well, too.", date: "2026-10-12" },
    { author: "Marcus T.", location: "Brooklyn, NY", rating: 5, title: "Heavy, solid, beautiful", body: "You can feel that it was made by hand. Slight irregularities in the rim that I love. Already ordered a second one as a gift.", date: "2026-09-03" },
    { author: "Priya S.", location: "Austin, TX", rating: 4, title: "Lovely, slightly smaller than expected", body: "Gorgeous piece. Check the dimensions carefully — I'd assumed it was a little larger, but it works perfectly on my console.", date: "2026-08-19" },
    { author: "Elena R.", location: "Chicago, IL", rating: 5, title: "Our most used piece", body: "We use it every single day and it still looks new after months in the dishwasher. Worth every penny.", date: "2026-07-27" },
    { author: "Tom W.", location: "Seattle, WA", rating: 5, title: "Quietly perfect", body: "Exactly the kind of understated object I was looking for. Colour matches the photos closely.", date: "2026-06-30" },
  ],
  glassware: [
    { author: "Jun K.", location: "San Francisco, CA", rating: 5, title: "Thin but tough", body: "Surprisingly durable — survived a fall onto a wooden floor. The weight in the hand is just right.", date: "2026-10-28" },
    { author: "Sophie M.", location: "Denver, CO", rating: 5, title: "Makes water feel special", body: "Sounds silly, but I drink more water since this lives on my desk. Clean lines, no seams.", date: "2026-09-21" },
    { author: "Daniel P.", location: "Boston, MA", rating: 4, title: "Beautiful, hand wash for longevity", body: "Fine in the dishwasher, but I hand wash to keep them sparkling. Really nice glass.", date: "2026-08-02" },
    { author: "Amara O.", location: "Atlanta, GA", rating: 5, title: "Gift-worthy", body: "Bought as a housewarming gift and the recipient loved them. Packaging was plastic-free.", date: "2026-07-14" },
  ],
  lighting: [
    { author: "Claire B.", location: "Minneapolis, MN", rating: 5, title: "The warmest light", body: "Transformed our bedroom. The shade gives the softest glow and the dimmer goes really low.", date: "2026-11-01" },
    { author: "Owen H.", location: "Raleigh, NC", rating: 5, title: "Looks expensive", body: "Feels like a lamp three times the price. Solid base, beautiful finish, quality cord.", date: "2026-10-06" },
    { author: "Rosa G.", location: "Los Angeles, CA", rating: 4, title: "Great lamp, bulb choice matters", body: "Lovely design. The included bulb is perfect — I tried a cooler one and it lost all its charm.", date: "2026-09-12" },
    { author: "Liam F.", location: "Philadelphia, PA", rating: 5, title: "Second one ordered", body: "Bought one for the living room and immediately ordered another for the hallway.", date: "2026-08-23" },
  ],
  kitchen: [
    { author: "Nadia A.", location: "Houston, TX", rating: 5, title: "Built to last", body: "Hefty and well made. It's the kind of tool I expect to hand down to my kids.", date: "2026-10-30" },
    { author: "Ben C.", location: "Madison, WI", rating: 5, title: "Use it daily", body: "Lives on the counter permanently because it's too nice to put away. Easy to clean.", date: "2026-09-15" },
    { author: "Grace Y.", location: "Oakland, CA", rating: 4, title: "Great quality", body: "Excellent craftsmanship. Took a week to arrive but it was well worth the wait.", date: "2026-08-08" },
    { author: "Mateo D.", location: "Miami, FL", rating: 5, title: "Functional and handsome", body: "Works better than the one it replaced and looks great in an open kitchen.", date: "2026-07-03" },
  ],
  "home-fragrance": [
    { author: "Isla N.", location: "Nashville, TN", rating: 5, title: "My signature scent now", body: "Fills the room without being overpowering. The throw is excellent even before it's lit.", date: "2026-11-04" },
    { author: "Ravi P.", location: "Jersey City, NJ", rating: 5, title: "Clean, even burn", body: "No tunnelling, no soot. Burned evenly right to the bottom. I've reused the vessel for pens.", date: "2026-10-17" },
    { author: "Megan J.", location: "Columbus, OH", rating: 4, title: "Lovely, subtle", body: "Beautiful scent. A little subtler than I expected in a large room, perfect in the bedroom.", date: "2026-09-25" },
    { author: "Chloe V.", location: "San Diego, CA", rating: 5, title: "Every guest asks about it", body: "People comment on the smell every time they come over. Restocking for the holidays.", date: "2026-08-11" },
  ],
  "furniture-objects": [
    { author: "Henry S.", location: "Washington, DC", rating: 5, title: "Heirloom quality", body: "Solid, beautifully finished and completely stable. Delivery team was careful and quick.", date: "2026-10-22" },
    { author: "Ava M.", location: "Salt Lake City, UT", rating: 5, title: "Pulls the room together", body: "It's a small thing but it makes the whole room feel finished. Photos don't do it justice.", date: "2026-09-30" },
    { author: "Noah E.", location: "Pittsburgh, PA", rating: 4, title: "Gorgeous material", body: "The natural variation is beautiful. Mine has more colour variation than the photo, which I love.", date: "2026-08-28" },
    { author: "Zoe K.", location: "Richmond, VA", rating: 5, title: "Excellent craftsmanship", body: "No wobble, perfect joins, lovely finish. You can tell real care went into it.", date: "2026-07-19" },
  ],
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getReviews(product: Product, count = 3): Review[] {
  const list = pool[product.category];
  if (!list || !product.reviewCount) return [];
  const start = hash(product.slug) % list.length;
  const out: Review[] = [];
  for (let i = 0; i < Math.min(count, list.length); i++) {
    const r = list[(start + i) % list.length];
    out.push({ ...r, id: `${product.slug}-r${i}` });
  }
  // Keep the shown sample consistent with the product's average rating.
  if (product.rating >= 4.8) return out.map((r) => ({ ...r, rating: Math.max(r.rating, 5) }));
  return out;
}

/** Rating distribution (5 → 1 stars) derived from the average and count. */
export function ratingBreakdown(product: Product): { stars: number; count: number }[] {
  const avg = product.rating;
  const weights = [5, 4, 3, 2, 1].map((s) => Math.exp(-Math.pow(s - avg, 2) * 1.6));
  const sum = weights.reduce((a, b) => a + b, 0);
  const counts = weights.map((w) => Math.round((w / sum) * product.reviewCount));
  return [5, 4, 3, 2, 1].map((stars, i) => ({ stars, count: counts[i] }));
}
