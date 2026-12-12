"use client";

import { ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";

import { deleteProductsAction, saveProductAction } from "@/actions/admin/products";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { controlClass, Field } from "@/components/ui/field";
import { slugify, variantKey } from "@/lib/catalog/helpers";
import type { Product } from "@/lib/catalog/types";
import { toast } from "@/lib/client/toast";

import { confirmAction } from "./confirm";
import { ImageUploader, type UploadedImage } from "./image-uploader";

interface ColorRow {
  key: string;
  /** Stored id for existing colours; derived from the name for new ones. */
  id?: string;
  name: string;
  hex: string;
}
interface SizeRow {
  key: string;
  id?: string;
  name: string;
  priceDelta: string;
  note: string;
}

type Errors = Partial<Record<string, string>>;

let seq = 0;
const rowKey = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;
const dec = (cents?: number) => (cents == null ? "" : (cents / 100).toFixed(2).replace(/\.00$/, ""));
const DEFAULT_KEY = "default";

function isDefaultOnly(colors: Product["colors"]) {
  return colors.length === 1 && colors[0].id === "default";
}

export function ProductForm({
  product,
  categories,
  maxMb,
  canDelete,
}: {
  product: Product | null;
  categories: { slug: string; name: string }[];
  maxMb: number;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [tagline, setTagline] = useState(product?.tagline ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [highlights, setHighlights] = useState((product?.highlights ?? []).join("\n"));
  const [materials, setMaterials] = useState(product?.materials ?? "");
  const [dimensions, setDimensions] = useState(product?.dimensions ?? "");
  const [care, setCare] = useState(product?.care ?? "");
  const [regularPrice, setRegularPrice] = useState(dec(product ? (product.compareAtPrice ?? product.price) : undefined));
  const [salePrice, setSalePrice] = useState(dec(product?.compareAtPrice ? product.price : undefined));
  const [category, setCategory] = useState(product?.category ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "Sorrel");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [status, setStatus] = useState<"active" | "draft">(product?.status ?? "draft");
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [tags, setTags] = useState((product?.tags ?? []).join(", "));
  const [threshold, setThreshold] = useState(String(product?.lowStockThreshold ?? 5));

  const initialColors = product && !isDefaultOnly(product.colors) ? product.colors : [];
  const [colors, setColors] = useState<ColorRow[]>(initialColors.map((c) => ({ key: c.id, id: c.id, name: c.name, hex: c.hex })));
  const [sizes, setSizes] = useState<SizeRow[]>(
    (product?.sizes ?? []).map((s) => ({ key: s.id, id: s.id, name: s.name, priceDelta: dec(s.priceDelta) || "0", note: s.note ?? "" })),
  );
  const [images, setImages] = useState<UploadedImage[]>((product?.images ?? []).map((i) => ({ ...i })));

  // Stock is tracked per (colour row, size row) so renaming a new variant keeps its numbers.
  const cellKey = (c: string, s?: string) => (s ? `${c}|${s}` : c);
  const initialStock = useMemo(() => {
    const m: Record<string, string> = {};
    for (const [k, v] of Object.entries(product?.stock ?? {})) {
      const [c, s] = k.split("/");
      m[cellKey(c, s)] = String(v);
    }
    return m;
  }, [product]);
  const [stock, setStock] = useState<Record<string, string>>(initialStock);

  const colorId = (c: ColorRow) => c.id ?? (slugify(c.name, 40) || c.key);
  const sizeId = (s: SizeRow) => s.id ?? (slugify(s.name, 40) || s.key);

  const colorRows = colors.length ? colors : [{ key: DEFAULT_KEY, id: DEFAULT_KEY, name: "Default", hex: "#D9D4CB" }];
  const cells = colorRows.flatMap((c) =>
    sizes.length ? sizes.map((s) => ({ cell: cellKey(c.key, s.key), key: variantKey(colorId(c), sizeId(s)), label: `${c.name || "New colour"} / ${s.name || "New size"}` })) : [{ cell: cellKey(c.key), key: variantKey(colorId(c)), label: colors.length ? c.name || "New colour" : "Stock" }],
  );
  const totalStock = cells.reduce((n, c) => n + (Number(stock[c.cell]) || 0), 0);

  const payload = () => {
    const byKey = new Map(colorRows.map((c) => [c.key, colorId(c)]));
    return {
      name,
      slug,
      tagline,
      description,
      highlights,
      materials,
      dimensions,
      care,
      regularPrice,
      salePrice,
      category,
      brand,
      sku,
      status,
      featured,
      tags,
      lowStockThreshold: threshold,
      colors: colors.map((c) => ({ id: colorId(c), name: c.name, hex: c.hex })),
      sizes: sizes.map((s) => ({ id: sizeId(s), name: s.name, priceDelta: s.priceDelta, note: s.note })),
      images: images.map((i) => ({ ...i, colorId: i.colorId ? byKey.get(i.colorId) : undefined })),
      stock: Object.fromEntries(
        cells.map((c) => {
          const base = product?.stock[c.key];
          return [c.key, { level: stock[c.cell] ?? "0", ...(base !== undefined ? { base } : {}) }];
        }),
      ),
    };
  };

  // Warn before leaving with unsaved changes.
  const snapshot = JSON.stringify(payload());
  const [saved, setSaved] = useState(snapshot);
  const dirty = snapshot !== saved;
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    start(async () => {
      const res = await saveProductAction(product?.id ?? null, payload());
      if (res.ok) {
        setErrors({});
        setSaved(snapshot);
        toast(res.message ?? "Saved", { tone: "success", action: res.data && status === "active" ? { label: "View in store", href: `/products/${res.data.slug}` } : undefined });
        if (!product && res.data) router.replace(`/admin/products/${res.data.id}`);
        return;
      }
      setErrors(res.errors ?? {});
      setFormError(res.message);
      toast(res.message, { tone: "error" });
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true'], [data-error='true']")?.scrollIntoView({ block: "center", behavior: "smooth" }));
    });
  };

  const remove = async () => {
    if (!product) return;
    const ok = await confirmAction({
      title: `Delete “${product.name}”?`,
      body: "The product, its images and its stock records will be removed from the store and the admin. Past orders keep their details. This can’t be undone — to hide it temporarily, set it to draft instead.",
      confirmLabel: "Delete product",
    });
    if (!ok) return;
    start(async () => {
      const res = await deleteProductsAction([product.id]);
      toast(res.message ?? (res.ok ? "Deleted" : "Failed"), { tone: res.ok ? "success" : "error" });
      if (res.ok) {
        setSaved(JSON.stringify(payload()));
        router.replace("/admin/products");
      }
    });
  };

  const err = (k: string) => errors[k];

  return (
    <form onSubmit={save} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-6">
        <Section title="Basics">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text
              id="name"
              label="Name"
              value={name}
              onChange={(v) => {
                setName(v);
                if (!slugTouched) setSlug(slugify(v));
              }}
              error={err("name")}
              maxLength={120}
              required
            />
            <Text
              id="slug"
              label="URL handle"
              value={slug}
              onChange={(v) => {
                setSlugTouched(true);
                setSlug(v);
              }}
              onBlur={() => setSlug(slugify(slug))}
              error={err("slug")}
              hint={`/products/${slugify(slug || name) || "…"}`}
              maxLength={80}
            />
          </div>
          <Text id="tagline" label="Tagline" value={tagline} onChange={setTagline} optional maxLength={160} hint="One line shown under the name." />
          <Area id="description" label="Description" value={description} onChange={setDescription} error={err("description")} rows={6} maxLength={5000} />
          <Area id="highlights" label="Highlights" value={highlights} onChange={setHighlights} optional rows={4} hint="One per line, up to 10." />
          <div className="grid gap-4 sm:grid-cols-3">
            <Area id="materials" label="Materials" value={materials} onChange={setMaterials} optional rows={3} maxLength={300} />
            <Area id="dimensions" label="Dimensions" value={dimensions} onChange={setDimensions} optional rows={3} maxLength={300} />
            <Area id="care" label="Care" value={care} onChange={setCare} optional rows={3} maxLength={500} />
          </div>
        </Section>

        <Section title="Images" description="The first image is the primary image on product cards and the product page.">
          <div data-error={err("images") ? "true" : undefined}>
            <ImageUploader images={images} onChange={setImages} maxMb={maxMb} colors={colors.map((c) => ({ id: c.key, name: c.name || "New colour" }))} error={err("images")} />
          </div>
        </Section>

        <Section title="Pricing">
          <div className="grid gap-4 sm:grid-cols-2">
            <Money id="regularPrice" label="Regular price" value={regularPrice} onChange={setRegularPrice} error={err("regularPrice")} />
            <Money id="salePrice" label="Sale price" value={salePrice} onChange={setSalePrice} error={err("salePrice")} optional hint="Leave empty when not on sale." />
          </div>
        </Section>

        <Section
          title="Variants"
          description="Add colours and sizes if the product comes in options. Every colour × size combination gets its own stock level."
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">Colours</h3>
              <Button size="sm" variant="outline" onClick={() => setColors((c) => [...c, { key: rowKey(), name: "", hex: "#D9D4CB" }])} disabled={colors.length >= 24}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add colour
              </Button>
            </div>
            {colors.length === 0 && <p className="text-sm text-muted">No colour options — the product is sold in one colour.</p>}
            {colors.map((c, i) => (
              <div key={c.key} className="flex flex-wrap items-start gap-2" data-error={err(`colors.${i}`) ? "true" : undefined}>
                <label className="sr-only" htmlFor={`color-hex-${c.key}`}>
                  Swatch colour for {c.name || `colour ${i + 1}`}
                </label>
                <input
                  id={`color-hex-${c.key}`}
                  type="color"
                  value={c.hex}
                  onChange={(e) => setColors((all) => all.map((x) => (x.key === c.key ? { ...x, hex: e.target.value } : x)))}
                  className="h-11 w-12 cursor-pointer rounded-sm border border-line-strong bg-white p-1"
                />
                <div className="min-w-[10rem] flex-1">
                  <label className="sr-only" htmlFor={`color-name-${c.key}`}>
                    Colour {i + 1} name
                  </label>
                  <input
                    id={`color-name-${c.key}`}
                    value={c.name}
                    placeholder="Colour name, e.g. Oat"
                    maxLength={40}
                    aria-invalid={err(`colors.${i}`) ? true : undefined}
                    onChange={(e) => setColors((all) => all.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))}
                    className={controlClass(!!err(`colors.${i}`), "h-11")}
                  />
                  {err(`colors.${i}`) && <p className="mt-1 text-xs font-medium text-danger">{err(`colors.${i}`)}</p>}
                </div>
                <RemoveRow label={`Remove colour ${c.name || i + 1}`} onClick={() => removeColor(c)} />
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3 border-t border-line pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">Sizes</h3>
              <Button size="sm" variant="outline" onClick={() => setSizes((s) => [...s, { key: rowKey(), name: "", priceDelta: "0", note: "" }])} disabled={sizes.length >= 24}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add size
              </Button>
            </div>
            {sizes.length === 0 && <p className="text-sm text-muted">No size options.</p>}
            {sizes.map((s, i) => (
              <div key={s.key} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[minmax(0,1.2fr)_8rem_minmax(0,1fr)_auto]" data-error={err(`sizes.${i}`) ? "true" : undefined}>
                <input
                  aria-label={`Size ${i + 1} name`}
                  value={s.name}
                  placeholder="Size name, e.g. Queen"
                  maxLength={40}
                  aria-invalid={err(`sizes.${i}`) ? true : undefined}
                  onChange={(e) => setSizes((all) => all.map((x) => (x.key === s.key ? { ...x, name: e.target.value } : x)))}
                  className={controlClass(!!err(`sizes.${i}`), "h-11")}
                />
                <div className="relative col-span-2 sm:col-span-1 sm:row-start-1 sm:col-start-2">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">+$</span>
                  <input
                    aria-label={`Extra cost for size ${s.name || i + 1}`}
                    value={s.priceDelta}
                    inputMode="decimal"
                    onChange={(e) => setSizes((all) => all.map((x) => (x.key === s.key ? { ...x, priceDelta: e.target.value } : x)))}
                    className={controlClass(false, "h-11 pl-8")}
                  />
                </div>
                <input
                  aria-label={`Note for size ${s.name || i + 1}`}
                  value={s.note}
                  placeholder="Note, e.g. 90 × 90 in (optional)"
                  maxLength={60}
                  onChange={(e) => setSizes((all) => all.map((x) => (x.key === s.key ? { ...x, note: e.target.value } : x)))}
                  className={cn(controlClass(false, "h-11"), "col-span-2 sm:col-span-1")}
                />
                <RemoveRow label={`Remove size ${s.name || i + 1}`} onClick={() => removeSize(s)} className="col-start-2 row-start-1 sm:col-start-4" />
                {err(`sizes.${i}`) && <p className="col-span-full text-xs font-medium text-danger">{err(`sizes.${i}`)}</p>}
              </div>
            ))}
          </div>
        </Section>

        <Section title="Inventory" description={`${totalStock} unit${totalStock === 1 ? "" : "s"} in stock across ${cells.length} variant${cells.length === 1 ? "" : "s"}. Changes are recorded in the stock history.`}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cells.map((c) => {
              const e = err(`stock.${c.key}`);
              const base = product?.stock[c.key];
              return (
                <div key={c.cell} data-error={e ? "true" : undefined}>
                  <Field id={`stock-${c.cell}`} label={c.label} error={e} hint={base !== undefined && String(base) !== (stock[c.cell] ?? "0") ? `Was ${base}` : undefined}>
                    <input
                      id={`stock-${c.cell}`}
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={stock[c.cell] ?? "0"}
                      aria-invalid={e ? true : undefined}
                      onChange={(ev) => setStock((s) => ({ ...s, [c.cell]: ev.target.value }))}
                      className={controlClass(!!e, "h-11")}
                    />
                  </Field>
                </div>
              );
            })}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Text id="sku" label="SKU" value={sku} onChange={(v) => setSku(v.toUpperCase())} error={err("sku")} optional hint={product ? undefined : "Left empty, one is generated."} maxLength={40} />
            <Text
              id="lowStockThreshold"
              label="Low-stock alert at"
              value={threshold}
              onChange={setThreshold}
              error={err("lowStockThreshold")}
              inputMode="numeric"
              hint="A variant at or below this level shows as low stock."
            />
          </div>
        </Section>
      </div>

      <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
        <Section title="Status">
          <fieldset className="space-y-2">
            <legend className="sr-only">Visibility</legend>
            {(
              [
                ["active", "Active", "Visible and purchasable in the store."],
                ["draft", "Draft", "Hidden from the store."],
              ] as const
            ).map(([v, l, d]) => (
              <label key={v} className={cn("flex cursor-pointer gap-3 rounded-md border p-3", status === v ? "border-ink bg-white" : "border-line")}>
                <input type="radio" name="status" value={v} checked={status === v} onChange={() => setStatus(v)} className="mt-1 accent-ink" />
                <span>
                  <span className="block text-sm font-medium">{l}</span>
                  <span className="block text-xs text-muted">{d}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="h-4 w-4 accent-ink" />
            Featured (shown first in “Featured” sorting)
          </label>
        </Section>

        <Section title="Organization">
          <Field id="category" label="Category" error={err("category")}>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-invalid={err("category") ? true : undefined}
              className={controlClass(!!err("category"), "h-11")}
            >
              <option value="">Choose a category…</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="mt-4 space-y-4">
            <Text id="brand" label="Brand" value={brand} onChange={setBrand} maxLength={60} />
            <Text id="tags" label="Tags" value={tags} onChange={setTags} optional hint="Comma separated. “new”, “bestseller” and “limited” show as badges." />
          </div>
        </Section>

        <div className="rounded-lg border border-line bg-white p-5">
          {formError && (
            <p className="mb-3 text-sm font-medium text-danger" role="alert">
              {formError}
            </p>
          )}
          <Button type="submit" full disabled={pending}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {product ? "Save changes" : "Create product"}
          </Button>
          <p className="mt-2 text-center text-xs text-muted" aria-live="polite">
            {dirty ? "You have unsaved changes." : product ? "All changes saved." : ""}
          </p>
          {product && (
            <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
              {product.status === "active" && (
                <a href={`/products/${product.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 text-sm underline underline-offset-4">
                  View in store <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {canDelete && (
                <Button variant="ghost" onClick={remove} disabled={pending} className="text-danger hover:bg-[#fbeceb]">
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete product
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </form>
  );

  async function removeColor(c: ColorRow) {
    const units = sizes.length ? sizes.reduce((n, s) => n + (Number(stock[cellKey(c.key, s.key)]) || 0), 0) : Number(stock[cellKey(c.key)]) || 0;
    if (units > 0 || c.id) {
      const ok = await confirmAction({
        title: `Remove colour “${c.name || "untitled"}”?`,
        body: `${units} unit${units === 1 ? "" : "s"} of stock for this colour will be written off when you save. Images assigned to it become shared.`,
        confirmLabel: "Remove colour",
      });
      if (!ok) return;
    }
    setColors((all) => all.filter((x) => x.key !== c.key));
    setImages((all) => all.map((i) => (i.colorId === c.key ? { ...i, colorId: undefined } : i)));
  }

  async function removeSize(s: SizeRow) {
    const units = colorRows.reduce((n, c) => n + (Number(stock[cellKey(c.key, s.key)]) || 0), 0);
    if (units > 0 || s.id) {
      const ok = await confirmAction({
        title: `Remove size “${s.name || "untitled"}”?`,
        body: `${units} unit${units === 1 ? "" : "s"} of stock for this size will be written off when you save.`,
        confirmLabel: "Remove size",
      });
      if (!ok) return;
    }
    setSizes((all) => all.filter((x) => x.key !== s.key));
  }
}

function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-white p-5 sm:p-6" aria-labelledby={`sec-${slugify(title)}`}>
      <h2 id={`sec-${slugify(title)}`} className="text-base font-medium">
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Text({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
  ...rest
}: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: ReactNode; optional?: boolean } & Omit<
  React.ComponentProps<"input">,
  "id" | "value" | "onChange"
>) {
  return (
    <Field id={id} label={label} error={error} hint={hint} optional={optional}>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={controlClass(!!error, "h-11")}
        {...rest}
      />
    </Field>
  );
}

function Area({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
  rows,
  maxLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  rows: number;
  maxLength?: number;
}) {
  return (
    <Field id={id} label={label} error={error} hint={hint} optional={optional}>
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={controlClass(!!error, "py-2.5 leading-relaxed")}
      />
    </Field>
  );
}

function Money({ id, label, value, onChange, error, hint, optional }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; optional?: boolean }) {
  return (
    <Field id={id} label={label} error={error} hint={hint} optional={optional}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">$</span>
        <input
          id={id}
          value={value}
          inputMode="decimal"
          placeholder="0.00"
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={controlClass(!!error, "h-11 pl-7")}
        />
      </div>
    </Field>
  );
}

function RemoveRow({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-line-strong text-muted hover:border-danger hover:text-danger", className)}>
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
