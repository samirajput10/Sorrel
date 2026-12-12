import type { Metadata } from "next";

import { CartView } from "@/components/cart/cart-view";
import { ProductGrid } from "@/components/product/product-card";
import { SectionHeading } from "@/components/ui/misc";
import { getBestsellers } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Your bag",
  robots: { index: false },
};

export default async function CartPage() {
  const suggestions = await getBestsellers(4);
  return (
    <div className="container-x pb-24 pt-8 md:pt-12">
      <h1 className="heading-display mb-8 text-[2.2rem] leading-tight md:text-[2.75rem]">Your bag</h1>
      <CartView />
      <section className="mt-20" aria-labelledby="suggest-title">
        <SectionHeading id="suggest-title" title="Customers also love" />
        <ProductGrid products={suggestions} className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 lg:grid-cols-4" />
      </section>
    </div>
  );
}
