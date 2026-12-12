"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/components/ui/cn";

const SIZES = "(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw";

/**
 * Primary product shot plus an alternate view that is only requested once
 * the pointer hovers the card, so grids don't download twice the images.
 */
export function CardImages({ src, hoverSrc, alt, preload }: { src: string; hoverSrc?: string; alt: string; preload?: boolean }) {
  const [wantHover, setWantHover] = useState(false);
  const [hoverReady, setHoverReady] = useState(false);
  return (
    <div className="absolute inset-0" onPointerEnter={(e) => e.pointerType === "mouse" && setWantHover(true)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={SIZES}
        quality={70}
        preload={preload}
        loading={preload ? "eager" : "lazy"}
        className={cn(
          "object-cover transition-[opacity,transform] duration-700 ease-out-soft group-hover:scale-[1.03]",
          hoverReady && "group-hover:opacity-0",
        )}
      />
      {hoverSrc && wantHover && (
        <Image
          src={hoverSrc}
          alt=""
          aria-hidden="true"
          fill
          sizes={SIZES}
          quality={70}
          onLoad={() => setHoverReady(true)}
          className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        />
      )}
    </div>
  );
}
