"use client";

import { Heart } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { toggleWishlist, useWishlist } from "@/lib/client/wishlist";

export function WishlistButton({
  slug,
  name,
  className,
  variant = "overlay",
}: {
  slug: string;
  name: string;
  className?: string;
  variant?: "overlay" | "inline";
}) {
  const saved = useWishlist((s) => s.includes(slug));
  return (
    <button
      type="button"
      onClick={() => toggleWishlist(slug, name)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-[background-color,transform] duration-200 active:scale-90",
        variant === "overlay" ? "h-9 w-9 bg-paper/85 backdrop-blur-sm hover:bg-paper" : "h-12 w-12 border border-line-strong hover:border-ink",
        className,
      )}
    >
      <Heart
        className={cn("h-[18px] w-[18px] transition-colors", saved ? "fill-clay text-clay" : "text-ink")}
        strokeWidth={1.6}
        aria-hidden="true"
      />
    </button>
  );
}
