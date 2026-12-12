"use client";

import { ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";

import { cn } from "@/components/ui/cn";
import type { ProductImage } from "@/lib/catalog/types";

const MAIN_SIZES = "(min-width: 1280px) 680px, (min-width: 1024px) 55vw, 100vw";

/**
 * Product gallery: thumbnails + hover zoom on desktop, swipeable carousel on
 * touch screens, and a full-screen lightbox with click/drag zoom everywhere.
 */
export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [lastImages, setLastImages] = useState(images);
  const trackRef = useRef<HTMLDivElement>(null);
  if (images !== lastImages) {
    setLastImages(images);
    setIndex(0);
  }

  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
  }, [images]);

  return (
    <div className="lg:grid lg:grid-cols-[76px_1fr] lg:gap-4">
      {/* Thumbnails (desktop) */}
      <ul className="hidden flex-col gap-3 lg:flex" aria-label="Product images">
        {images.map((img, i) => (
          <li key={img.src}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show image ${i + 1}: ${img.alt}`}
              aria-current={i === index}
              className={cn(
                "relative block aspect-[4/5] w-full overflow-hidden rounded-sm bg-photo ring-offset-2 ring-offset-paper transition-shadow",
                i === index ? "ring-[1.5px] ring-ink" : "opacity-80 hover:opacity-100",
              )}
            >
              <Image src={img.src} alt="" fill sizes="76px" quality={70} className="object-cover" />
            </button>
          </li>
        ))}
      </ul>

      {/* Main image with hover zoom (desktop) */}
      <div className="relative hidden lg:block">
        <HoverZoom image={images[index]} onOpen={() => setLightbox(true)} priority={index === 0} />
      </div>

      {/* Swipe carousel (mobile/tablet) */}
      <div className="relative -mx-5 sm:mx-0 lg:hidden">
        <div
          ref={trackRef}
          className="no-scrollbar relative flex snap-x snap-mandatory overflow-x-auto sm:rounded-md"
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== index) setIndex(i);
          }}
          aria-label={`${name} images`}
          role="region"
        >
          {images.map((img, i) => (
            <button
              key={img.src}
              type="button"
              onClick={() => {
                setIndex(i);
                setLightbox(true);
              }}
              className="relative aspect-[4/5] w-full shrink-0 snap-center bg-photo"
              aria-label={`Open image ${i + 1} of ${images.length} full screen`}
            >
              <Image
                src={img.src}
                alt={img.alt}
                fill
                sizes={MAIN_SIZES}
                quality={80}
                preload={i === 0}
                loading={i === 0 ? "eager" : "lazy"}
                className="object-cover"
              />
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-1.5" aria-hidden="true">
          {images.map((img, i) => (
            <span key={img.src} className={cn("h-1.5 rounded-full bg-ink transition-all", i === index ? "w-5 opacity-80" : "w-1.5 opacity-30")} />
          ))}
        </div>
      </div>

      {lightbox && <Lightbox images={images} start={index} onClose={(i) => { setIndex(i); setLightbox(false); }} />}
    </div>
  );
}

function HoverZoom({ image, onOpen, priority }: { image: ProductImage; onOpen: () => void; priority: boolean }) {
  const [origin, setOrigin] = useState<string | null>(null);
  const move = (e: RPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerMove={move}
      onPointerLeave={() => setOrigin(null)}
      className="group relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden rounded-md bg-photo"
      aria-label="Open full-screen image viewer"
    >
      <Image
        key={image.src}
        src={image.src}
        alt={image.alt}
        fill
        sizes={MAIN_SIZES}
        quality={80}
        preload={priority}
        loading={priority ? "eager" : "lazy"}
        className="animate-fade-in object-cover transition-transform duration-200 ease-out"
        style={origin ? { transform: "scale(2)", transformOrigin: origin } : undefined}
      />
      <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-paper/85 px-3 py-1.5 text-xs font-medium opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
        <Expand className="h-3.5 w-3.5" aria-hidden="true" /> Click to expand
      </span>
    </button>
  );
}

function Lightbox({ images, start, onClose }: { images: ProductImage[]; start: number; onClose: (index: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState(false);
  const [pan, setPan] = useState({ x: 50, y: 50 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  const go = (d: number) => {
    setZoom(false);
    setI((x) => (x + d + images.length) % images.length);
  };

  return (
    <dialog
      ref={ref}
      aria-label="Image viewer"
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-paper p-0 backdrop:bg-ink/60"
      onCancel={(e) => {
        e.preventDefault();
        onClose(i);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm text-muted tabular-nums" aria-live="polite">
            {i + 1} / {images.length}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => !z)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper-2"
              aria-label={zoom ? "Zoom out" : "Zoom in"}
            >
              {zoom ? <ZoomOut className="h-5 w-5" aria-hidden="true" /> : <ZoomIn className="h-5 w-5" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => onClose(i)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper-2"
              aria-label="Close image viewer"
              autoFocus
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          className={cn("relative flex-1 touch-none overflow-hidden bg-photo", zoom ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
          onClick={(e) => {
            if (drag.current && (Math.abs(e.clientX - drag.current.x) > 4 || Math.abs(e.clientY - drag.current.y) > 4)) return;
            if (!zoom) {
              const r = e.currentTarget.getBoundingClientRect();
              setPan({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }
            setZoom((z) => !z);
          }}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
          }}
          onPointerMove={(e) => {
            if (!zoom || !drag.current || e.buttons === 0) return;
            const r = e.currentTarget.getBoundingClientRect();
            const dx = ((e.clientX - drag.current.x) / r.width) * 100;
            const dy = ((e.clientY - drag.current.y) / r.height) * 100;
            setPan({ x: Math.min(100, Math.max(0, drag.current.px - dx)), y: Math.min(100, Math.max(0, drag.current.py - dy)) });
          }}
        >
          <Image
            key={images[i].src}
            src={images[i].src}
            alt={images[i].alt}
            fill
            sizes="100vw"
            quality={80}
            draggable={false}
            className="select-none object-contain transition-transform duration-300 ease-out-soft"
            style={{ transform: zoom ? "scale(2.4)" : undefined, transformOrigin: `${pan.x}% ${pan.y}%` }}
          />
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(-1);
                }}
                className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 shadow-sm hover:bg-paper"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(1);
                }}
                className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 shadow-sm hover:bg-paper"
                aria-label="Next image"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
        <ul className="flex justify-center gap-2 px-4 py-3" aria-label="Choose image">
          {images.map((img, n) => (
            <li key={img.src}>
              <button
                type="button"
                onClick={() => {
                  setZoom(false);
                  setI(n);
                }}
                aria-label={`Image ${n + 1}`}
                aria-current={n === i}
                className={cn("relative block h-16 w-13 overflow-hidden rounded-sm bg-photo", n === i ? "ring-[1.5px] ring-ink ring-offset-2" : "opacity-70")}
              >
                <Image src={img.src} alt="" fill sizes="52px" quality={70} className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
