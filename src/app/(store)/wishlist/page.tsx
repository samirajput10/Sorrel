import type { Metadata } from "next";

import { WishlistView } from "@/components/wishlist/wishlist-view";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Pieces you've saved for later.",
  robots: { index: false },
};

export default function WishlistPage() {
  return (
    <div className="container-x pb-24 pt-8 md:pt-12">
      <h1 className="heading-display mb-2 text-[2.2rem] leading-tight md:text-[2.75rem]">Wishlist</h1>
      <p className="mb-8 max-w-xl text-muted">Saved on this device. Sign in and they&apos;ll be waiting for you when you come back.</p>
      <WishlistView />
    </div>
  );
}
