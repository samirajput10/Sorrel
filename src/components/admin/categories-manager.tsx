"use client";

import { ArrowDown, ArrowUp, FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { deleteCategoryAction, reorderCategoriesAction, saveCategoryAction } from "@/actions/admin/categories";
import { Button } from "@/components/ui/button";
import { controlClass, Field } from "@/components/ui/field";
import { slugify } from "@/lib/catalog/helpers";
import { toast } from "@/lib/client/toast";

import { Modal } from "./confirm";
import { ImageUploader, type UploadedImage } from "./image-uploader";
import { Empty } from "./ui";

export interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  blurb: string;
  description: string;
  image: string;
  productCount: number;
  activeCount: number;
}

export function CategoriesManager({ rows, canDelete, maxMb }: { rows: CategoryRow[]; canDelete: boolean; maxMb: number }) {
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [pending, start] = useTransition();

  const move = (i: number, d: -1 | 1) => {
    const ids = rows.map((r) => r.id);
    const j = i + d;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    start(async () => {
      const res = await reorderCategoriesAction(ids);
      toast(res.message ?? "Saved", { tone: res.ok ? "success" : "error" });
    });
  };

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add category
        </Button>
      </div>
      {rows.length === 0 ? (
        <Empty icon={<FolderTree className="h-6 w-6" />} title="No categories yet">
          Categories group products in the store navigation and shop filters.
        </Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
          {rows.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-sm bg-photo">
                {c.image && <Image src={c.image} alt="" fill sizes="56px" quality={60} className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.name}</p>
                <p className="truncate text-sm text-muted">/{c.slug}{c.blurb ? ` · ${c.blurb}` : ""}</p>
                <p className="mt-1 text-sm">
                  <Link href={`/admin/products?category=${c.slug}`} className="underline underline-offset-4">
                    {c.productCount} product{c.productCount === 1 ? "" : "s"}
                  </Link>
                  <span className="text-muted"> · {c.activeCount} active</span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <IconButton label={`Move ${c.name} up`} disabled={pending || i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </IconButton>
                <IconButton label={`Move ${c.name} down`} disabled={pending || i === rows.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </IconButton>
                <IconButton label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
                {canDelete && (
                  <IconButton label={`Delete ${c.name}`} onClick={() => setDeleting(c)} danger>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <CategoryDialog key={editing === "new" ? "new" : editing.id} category={editing === "new" ? null : editing} maxMb={maxMb} onClose={() => setEditing(null)} />}
      {deleting && <DeleteDialog key={deleting.id} category={deleting} others={rows.filter((r) => r.id !== deleting.id)} onClose={() => setDeleting(null)} />}
    </>
  );
}

function IconButton({ label, children, onClick, disabled, danger }: { label: string; children: React.ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-paper-2 disabled:opacity-30 ${danger ? "hover:text-danger" : ""}`}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

function useOpen() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return ref;
}

function CategoryDialog({ category, maxMb, onClose }: { category: CategoryRow | null; maxMb: number; onClose: () => void }) {
  const ref = useOpen();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!category);
  const [blurb, setBlurb] = useState(category?.blurb ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [image, setImage] = useState<UploadedImage[]>(category?.image ? [{ id: "img", url: category.image, alt: "" }] : []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveCategoryAction(category?.id ?? null, { name, slug, blurb, description, image: image[0]?.url ?? "" });
      if (res.ok) {
        toast(res.message ?? "Saved", { tone: "success" });
        onClose();
      } else {
        setErrors(res.errors ?? {});
        toast(res.message, { tone: "error" });
      }
    });
  };

  return (
    <Modal dialogRef={ref} title={category ? `Edit ${category.name}` : "New category"} onCancel={onClose} wide>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <Field id="cat-name" label="Name" error={errors.name}>
          <input
            id="cat-name"
            value={name}
            maxLength={60}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value, 60));
            }}
            aria-invalid={errors.name ? true : undefined}
            className={controlClass(!!errors.name, "h-11")}
          />
        </Field>
        <Field id="cat-slug" label="URL handle" error={errors.slug} hint={`/shop/${slugify(slug || name, 60) || "…"}${category && slug !== category.slug ? " — old links will stop working" : ""}`}>
          <input
            id="cat-slug"
            value={slug}
            maxLength={60}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            onBlur={() => setSlug(slugify(slug, 60))}
            aria-invalid={errors.slug ? true : undefined}
            className={controlClass(!!errors.slug, "h-11")}
          />
        </Field>
        <Field id="cat-blurb" label="Short line" optional hint="Shown on category tiles and menus.">
          <input id="cat-blurb" value={blurb} maxLength={120} onChange={(e) => setBlurb(e.target.value)} className={controlClass(false, "h-11")} />
        </Field>
        <Field id="cat-desc" label="Description" optional hint="Shown on the category page and used as its search description.">
          <textarea id="cat-desc" value={description} maxLength={1000} rows={3} onChange={(e) => setDescription(e.target.value)} className={controlClass(false, "py-2.5")} />
        </Field>
        <div>
          <p className="mb-2 text-sm font-medium">Image</p>
          <ImageUploader images={image} onChange={setImage} maxMb={maxMb} single error={errors.image} />
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : category ? "Save category" : "Create category"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ category, others, onClose }: { category: CategoryRow; others: CategoryRow[]; onClose: () => void }) {
  const ref = useOpen();
  const [pending, start] = useTransition();
  const [target, setTarget] = useState("");
  const [ack, setAck] = useState(false);
  const has = category.productCount > 0;
  const blocked = has && (!target || !ack);

  const submit = () =>
    start(async () => {
      const res = await deleteCategoryAction(category.id, has ? target : undefined);
      toast(res.message ?? "Deleted", { tone: res.ok ? "success" : "error" });
      if (res.ok) onClose();
    });

  return (
    <Modal dialogRef={ref} title={`Delete ${category.name}?`} onCancel={onClose} icon={<Trash2 className="h-5 w-5" aria-hidden="true" />}>
      {has ? (
        others.length ? (
          <div className="mt-3 space-y-4 text-sm">
            <p>
              {category.name} has {category.productCount} product{category.productCount === 1 ? "" : "s"}. Choose a category to move{" "}
              {category.productCount === 1 ? "it" : "them"} to before deleting.
            </p>
            <Field id="reassign" label="Move products to">
              <select id="reassign" value={target} onChange={(e) => setTarget(e.target.value)} className={controlClass(false, "h-11")}>
                <option value="">Choose a category…</option>
                {others.map((o) => (
                  <option key={o.id} value={o.slug}>
                    {o.name}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 h-4 w-4 accent-ink" />
              <span>I understand the products move and /shop/{category.slug} stops working.</span>
            </label>
          </div>
        ) : (
          <p className="mt-3 text-sm">This is the only category and it still has products. Create another category to move them to first.</p>
        )
      ) : (
        <p className="mt-3 text-sm">The category has no products. Its page /shop/{category.slug} will stop working. This can&apos;t be undone.</p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} autoFocus>
          Cancel
        </Button>
        <Button onClick={submit} disabled={pending || blocked || (has && !others.length)} className="bg-danger hover:bg-[#8f1e18]">
          {pending ? "Deleting…" : has ? "Move products & delete" : "Delete category"}
        </Button>
      </div>
    </Modal>
  );
}
