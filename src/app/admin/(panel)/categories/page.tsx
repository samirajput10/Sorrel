import type { Metadata } from "next";
import { Suspense } from "react";

import { CategoriesManager } from "@/components/admin/categories-manager";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { can, requireAdmin } from "@/lib/server/auth";
import { listCategoriesWithCounts } from "@/lib/server/data/categories";
import { MAX_UPLOAD_BYTES } from "@/lib/server/data/media";

export const metadata: Metadata = { title: "Categories" };

async function Categories() {
  const admin = await requireAdmin("categories:edit", "/admin/categories");
  const list = await listCategoriesWithCounts();
  const rows = list.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    blurb: c.blurb,
    description: c.description,
    image: c.image,
    productCount: c.productCount,
    activeCount: c.activeCount,
  }));
  return (
    <>
      <PageHeader title="Categories" description="The order here is the order in the store menu and on the home page. To move products between categories, select them on the Products page." />
      <CategoriesManager rows={rows} canDelete={can(admin.role, "categories:delete")} maxMb={MAX_UPLOAD_BYTES / 1024 / 1024} />
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Categories />
    </Suspense>
  );
}
