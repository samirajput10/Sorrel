import type { Metadata } from "next";
import { Suspense } from "react";

import { ProductForm } from "@/components/admin/product-form";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { LinkButton } from "@/components/ui/button";
import { can, requireAdmin } from "@/lib/server/auth";
import { listCategories } from "@/lib/server/data/categories";
import { MAX_UPLOAD_BYTES } from "@/lib/server/data/media";

export const metadata: Metadata = { title: "New product" };

async function NewProduct() {
  const admin = await requireAdmin("products:edit", "/admin/products/new");
  const categories = await listCategories();
  return (
    <>
      <PageHeader title="New product" back={{ href: "/admin/products", label: "Products" }} description="Products are saved as drafts until you set them to active." />
      {categories.length ? (
        <ProductForm product={null} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} maxMb={MAX_UPLOAD_BYTES / 1024 / 1024} canDelete={can(admin.role, "products:delete")} />
      ) : (
        <div className="rounded-lg border border-line bg-white p-6 text-sm">
          <p>Create a category first — every product belongs to one.</p>
          <LinkButton href="/admin/categories" size="sm" className="mt-4">
            Go to categories
          </LinkButton>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewProduct />
    </Suspense>
  );
}
