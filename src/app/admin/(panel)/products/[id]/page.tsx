import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ProductForm } from "@/components/admin/product-form";
import { PageHeader, PageSkeleton, Pill } from "@/components/admin/ui";
import { can, requireAdmin } from "@/lib/server/auth";
import { listCategories } from "@/lib/server/data/categories";
import { MAX_UPLOAD_BYTES } from "@/lib/server/data/media";
import { getProductById } from "@/lib/server/data/products";

export const metadata: Metadata = { title: "Edit product" };

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin("products:edit", `/admin/products/${id}`);
  if (!/^p[_A-Za-z0-9]{2,40}$/.test(id)) notFound();
  const [product, categories] = await Promise.all([getProductById(id), listCategories()]);
  if (!product) notFound();
  const { _id, ...plain } = product as typeof product & { _id?: unknown };
  void _id;
  return (
    <>
      <PageHeader
        title={product.name}
        back={{ href: "/admin/products", label: "Products" }}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>SKU {product.sku}</span>
            <Pill className={product.status === "active" ? "bg-[#e5efe8] text-success" : "bg-paper-2 text-muted"}>{product.status === "active" ? "Active" : "Draft"}</Pill>
          </span>
        }
      />
      <ProductForm
        key={product.updatedAt ?? product.createdAt}
        product={JSON.parse(JSON.stringify(plain))}
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
        maxMb={MAX_UPLOAD_BYTES / 1024 / 1024}
        canDelete={can(admin.role, "products:delete")}
      />
    </>
  );
}

export default function Page(props: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditProduct params={props.params} />
    </Suspense>
  );
}
