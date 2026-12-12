import { Package, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { ClearFilters, FilterForm, SearchField, SelectField } from "@/components/admin/filter-form";
import { ProductsTable } from "@/components/admin/products-table";
import { Card, Empty, PageHeader, PageSkeleton, Pagination, withParams } from "@/components/admin/ui";
import { LinkButton } from "@/components/ui/button";
import { money } from "@/lib/admin-format";
import { can, requireAdmin } from "@/lib/server/auth";
import { listCategories } from "@/lib/server/data/categories";
import { variantKeysOf } from "@/lib/server/data/inventory";
import { adminListProducts, type AdminProductQuery, type Availability, type ProductSort } from "@/lib/server/data/products";

export const metadata: Metadata = { title: "Products" };

type SP = Record<string, string | string[] | undefined>;
const SORTS: { value: ProductSort | ""; label: string }[] = [
  { value: "", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A–Z" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "stock-asc", label: "Stock: low to high" },
  { value: "stock-desc", label: "Stock: high to low" },
];

async function Products({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requireAdmin("products:edit", "/admin/products");
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined))?.slice(0, 100);
  const categories = await listCategories();
  const catSlugs = new Set(categories.map((c) => c.slug));
  const sort = one("sort") as ProductSort | undefined;
  const availability = one("availability") as Availability | undefined;
  const q: AdminProductQuery = {
    q: one("q")?.trim() || undefined,
    category: one("category") && catSlugs.has(one("category")!) ? one("category") : undefined,
    status: one("status") === "active" || one("status") === "draft" ? (one("status") as "active" | "draft") : undefined,
    availability: availability && ["in", "low", "out"].includes(availability) ? availability : undefined,
    featured: one("featured") === "1" || undefined,
    sort: SORTS.some((s) => s.value === sort) ? sort : undefined,
    page: Number(one("page")) || 1,
  };
  const params: Record<string, string> = {};
  for (const k of ["q", "category", "status", "availability", "sort"] as const) if (q[k]) params[k] = String(q[k]);
  if (q.featured) params.featured = "1";
  const filtered = Object.keys(params).some((k) => k !== "sort");
  const res = await adminListProducts(q);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));

  const rows = res.items.map((p) => {
    const keys = variantKeysOf(p);
    const levels = keys.map((k) => p.stock[k] ?? 0);
    const threshold = p.lowStockThreshold ?? 5;
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      image: p.images[0]?.url,
      category: catName.get(p.category) ?? p.category,
      price: money(p.price),
      compareAt: p.compareAtPrice ? money(p.compareAtPrice) : undefined,
      stock: p.totalStock,
      stockLevel: (levels.some((l) => l <= 0) ? "out" : levels.some((l) => l <= threshold) ? "low" : "ok") as "ok" | "low" | "out",
      variants: keys.length,
      status: p.status,
      featured: p.featured,
    };
  });

  return (
    <>
      <PageHeader
        title="Products"
        description={`${res.total.toLocaleString()} ${filtered ? "matching" : "products"}`}
        actions={
          <LinkButton href="/admin/products/new" size="sm">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add product
          </LinkButton>
        }
      />
      <Card bodyClassName="p-0">
        <div className="border-b border-line p-4">
          <FilterForm action="/admin/products">
            <SearchField defaultValue={q.q} placeholder="Name, SKU, brand or tag…" label="Search products" />
            <SelectField name="category" label="Category" defaultValue={q.category} options={[{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: c.slug, label: c.name }))]} />
            <SelectField
              name="status"
              label="Status"
              defaultValue={q.status}
              options={[
                { value: "", label: "Any status" },
                { value: "active", label: "Active" },
                { value: "draft", label: "Draft" },
              ]}
            />
            <SelectField
              name="availability"
              label="Availability"
              defaultValue={q.availability}
              options={[
                { value: "", label: "Any stock" },
                { value: "in", label: "In stock" },
                { value: "low", label: "Low or partly sold out" },
                { value: "out", label: "Sold out" },
              ]}
            />
            <SelectField
              name="featured"
              label="Featured"
              defaultValue={q.featured ? "1" : ""}
              options={[
                { value: "", label: "All" },
                { value: "1", label: "Featured only" },
              ]}
            />
            <SelectField name="sort" label="Sort" defaultValue={q.sort} options={SORTS} />
            <ClearFilters href="/admin/products" show={filtered} />
          </FilterForm>
        </div>
        {rows.length ? (
          <>
            <ProductsTable rows={rows} canDelete={can(admin.role, "products:delete")} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />
            <Pagination page={res.page} pageCount={res.pageCount} total={res.total} perPage={res.perPage} href={(p) => withParams("/admin/products", params, { page: p })} />
          </>
        ) : (
          <Empty
            icon={<Package className="h-5 w-5" aria-hidden="true" />}
            title={filtered ? "No products match these filters" : "No products yet"}
            action={
              !filtered && (
                <LinkButton href="/admin/products/new" size="sm">
                  Add your first product
                </LinkButton>
              )
            }
          >
            {filtered ? "Try a different search or clear the filters." : "Products you add here appear in the store when they're active."}
          </Empty>
        )}
      </Card>
    </>
  );
}

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Products searchParams={searchParams} />
    </Suspense>
  );
}
