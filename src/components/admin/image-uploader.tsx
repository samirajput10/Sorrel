"use client";

import { ImagePlus, Loader2, Star, Trash2, UploadCloud, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

export interface UploadedImage {
  id: string;
  url: string;
  alt: string;
  colorId?: string;
  width?: number;
  height?: number;
}

interface Staged {
  key: string;
  file: File;
  preview: string;
  error?: string;
}

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

let seq = 0;
const newId = () => `img${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Upload staged files to the server, which validates and re-encodes them. */
async function upload(files: File[]): Promise<({ ok: true; url: string; width: number; height: number } | { ok: false; error: string })[]> {
  const fd = new FormData();
  for (const f of files) fd.append("file", f);
  const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
  const body = (await res.json().catch(() => ({}))) as { results?: never[]; error?: string };
  if (!res.ok || !body.results) throw new Error(body.error ?? `Upload failed (${res.status})`);
  return body.results;
}

/**
 * Pick or drop images, preview them, then upload. Uploaded images can be
 * reordered to choose the primary image, given alt text, assigned to a
 * colour, or removed. Only URLs are kept in the form; the files live in
 * media storage.
 */
export function ImageUploader({
  images,
  onChange,
  maxMb,
  max = 24,
  colors,
  single,
  error,
}: {
  images: UploadedImage[];
  onChange: (next: UploadedImage[]) => void;
  maxMb: number;
  max?: number;
  colors?: { id: string; name: string }[];
  single?: boolean;
  error?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [staged, setStaged] = useState<Staged[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const limit = single ? 1 : max;

  // Release preview URLs when they are no longer shown.
  const stagedRef = useRef(staged);
  useEffect(() => {
    stagedRef.current = staged;
  }, [staged]);
  useEffect(() => () => stagedRef.current.forEach((s) => URL.revokeObjectURL(s.preview)), []);

  const add = (list: FileList | File[]) => {
    setMessage(null);
    const next: Staged[] = [];
    for (const file of Array.from(list)) {
      let err: string | undefined;
      if (!TYPES.includes(file.type)) err = "Not a JPEG, PNG, WebP, AVIF or GIF image";
      else if (file.size > maxMb * 1024 * 1024) err = `Larger than ${maxMb} MB`;
      next.push({ key: newId(), file, preview: URL.createObjectURL(file), error: err });
    }
    setStaged((s) => (single ? [...s.map((x) => (URL.revokeObjectURL(x.preview), x)).slice(0, 0), ...next.slice(0, 1)] : [...s, ...next]));
  };

  const removeStaged = (key: string) =>
    setStaged((s) => {
      const hit = s.find((x) => x.key === key);
      if (hit) URL.revokeObjectURL(hit.preview);
      return s.filter((x) => x.key !== key);
    });

  const valid = staged.filter((s) => !s.error);
  const room = limit - (single ? 0 : images.length);

  const doUpload = async () => {
    const batch = valid.slice(0, Math.max(0, room));
    if (!batch.length) return;
    setBusy(true);
    setMessage(null);
    try {
      const out: UploadedImage[] = [];
      const failed = new Map<string, string>();
      // Upload in groups of 5 to keep requests small.
      for (let i = 0; i < batch.length; i += 5) {
        const group = batch.slice(i, i + 5);
        const results = await upload(group.map((g) => g.file));
        results.forEach((r, j) => {
          const s = group[j];
          if (r.ok) out.push({ id: newId(), url: r.url, alt: "", width: r.width, height: r.height });
          else failed.set(s.key, r.error);
        });
      }
      onChange(single ? out.slice(0, 1) : [...images, ...out]);
      setStaged((s) =>
        s
          .filter((x) => {
            const uploaded = batch.some((b) => b.key === x.key) && !failed.has(x.key);
            if (uploaded) URL.revokeObjectURL(x.preview);
            return !uploaded;
          })
          .map((x) => (failed.has(x.key) ? { ...x, error: failed.get(x.key) } : x)),
      );
      setMessage(`${out.length} image${out.length === 1 ? "" : "s"} uploaded${failed.size ? `, ${failed.size} failed` : ""}. Save to keep the changes.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const update = (id: string, patch: Partial<UploadedImage>) => onChange(images.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const makePrimary = (id: string) => {
    const hit = images.find((i) => i.id === id)!;
    onChange([hit, ...images.filter((i) => i.id !== id)]);
  };
  const move = (id: string, d: -1 | 1) => {
    const i = images.findIndex((x) => x.id === id);
    const j = i + d;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      {images.length > 0 && (
        <ul className={cn("grid gap-3", single ? "max-w-[220px] grid-cols-1" : "grid-cols-2 sm:grid-cols-3")}>
          {images.map((img, i) => (
            <li key={img.id} className="overflow-hidden rounded-md border border-line bg-white">
              <div className="relative aspect-[4/5] bg-photo">
                <Image src={img.url} alt={img.alt || "Product image"} fill sizes="200px" quality={70} className="object-cover" />
                {i === 0 && !single && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[0.7rem] font-medium text-paper">
                    <Star className="h-3 w-3" aria-hidden="true" /> Primary
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onChange(images.filter((x) => x.id !== img.id))}
                  className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-ink hover:bg-white"
                  aria-label={`Remove image ${i + 1}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-2 p-2">
                <label className="block">
                  <span className="sr-only">Alt text for image {i + 1}</span>
                  <input
                    value={img.alt}
                    onChange={(e) => update(img.id, { alt: e.target.value.slice(0, 200) })}
                    placeholder="Alt text (describe the image)"
                    className="h-8 w-full rounded-sm border border-line-strong px-2 text-xs"
                  />
                </label>
                {!single && colors && colors.length > 1 && (
                  <label className="block">
                    <span className="sr-only">Colour for image {i + 1}</span>
                    <select value={img.colorId ?? ""} onChange={(e) => update(img.id, { colorId: e.target.value || undefined })} className="h-8 w-full rounded-sm border border-line-strong bg-white px-1.5 text-xs">
                      <option value="">All colours</option>
                      {colors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} only
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!single && (
                  <div className="flex gap-1">
                    {i > 0 && (
                      <button type="button" onClick={() => makePrimary(img.id)} className="h-7 flex-1 whitespace-nowrap rounded-sm border border-line-strong px-1 text-xs hover:border-ink">
                        Set primary
                      </button>
                    )}
                    <button type="button" onClick={() => move(img.id, -1)} disabled={i === 0} className="h-7 w-8 rounded-sm border border-line-strong text-xs hover:border-ink disabled:opacity-40" aria-label="Move earlier">
                      ←
                    </button>
                    <button type="button" onClick={() => move(img.id, 1)} disabled={i === images.length - 1} className="h-7 w-8 rounded-sm border border-line-strong text-xs hover:border-ink disabled:opacity-40" aria-label="Move later">
                      →
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {(single || images.length < limit) && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            if (e.dataTransfer.files.length) add(e.dataTransfer.files);
          }}
          className={cn(
            "flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-8 text-center text-sm transition-colors",
            drag ? "border-ink bg-paper-2" : error ? "border-danger" : "border-line-strong",
          )}
        >
          <ImagePlus className="h-6 w-6 text-muted" aria-hidden="true" />
          <p>
            <label htmlFor={inputId} className="cursor-pointer font-medium underline underline-offset-4">
              Choose {single ? "an image" : "images"}
            </label>{" "}
            or drag {single ? "one" : "them"} here
          </p>
          <p className="text-xs text-muted">
            JPEG, PNG, WebP, AVIF or GIF · up to {maxMb} MB each · at least 200 × 200 px. Images are resized to at most 2400 px and converted to WebP.
          </p>
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept={TYPES.join(",")}
            multiple={!single}
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.length) add(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      )}

      {staged.length > 0 && (
        <div className="rounded-md border border-line bg-paper p-3">
          <p className="mb-2 text-sm font-medium">Ready to upload</p>
          <ul className="flex flex-wrap gap-2">
            {staged.map((s) => (
              <li key={s.key} className="relative w-24">
                <div className={cn("relative aspect-[4/5] overflow-hidden rounded-sm bg-photo", s.error && "ring-2 ring-danger")}>
                  {/* Local preview (blob URL) before upload. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.preview} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeStaged(s.key)}
                    className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-paper/90"
                    aria-label={`Don't upload ${s.file.name}`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-1 truncate text-[0.7rem] text-muted" title={s.file.name}>
                  {s.file.name}
                </p>
                {s.error && <p className="text-[0.7rem] font-medium text-danger">{s.error}</p>}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={doUpload} disabled={busy || !valid.length || room <= 0}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UploadCloud className="h-4 w-4" aria-hidden="true" />}
              {busy ? "Uploading…" : `Upload ${Math.min(valid.length, Math.max(room, 0))} image${valid.length === 1 ? "" : "s"}`}
            </Button>
            {room < valid.length && <span className="text-xs text-muted">Only {Math.max(room, 0)} more can be added.</span>}
          </div>
        </div>
      )}
      <p role="status" className="text-xs text-muted">
        {message}
      </p>
      {error && (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
