import { can, getAdmin } from "@/lib/server/auth";
import { MAX_UPLOAD_BYTES, storeImage, UploadError } from "@/lib/server/data/media";
import { rateLimit } from "@/lib/server/rate-limit";

const MAX_FILES = 10;

/**
 * Image upload for products and categories. Admin-only, same-origin only,
 * rate-limited; each file is verified by content and re-encoded (see
 * lib/server/data/media.ts). Responds with the stored URLs and sizes.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return Response.json({ error: "Cross-site upload refused" }, { status: 403 });

  const admin = await getAdmin();
  if (!admin) return Response.json({ error: "Your admin session has expired. Sign in again." }, { status: 401 });
  if (!can(admin.role, "products:edit") && !can(admin.role, "categories:edit")) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (!rateLimit(`upload:${admin.id}`, 60, 10 * 60_000).ok) return Response.json({ error: "Too many uploads. Wait a few minutes." }, { status: 429 });

  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES * MAX_FILES + 1024 * 64) return Response.json({ error: "Upload too large" }, { status: 413 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Expected multipart form data" }, { status: 400 });
  }
  const files = form.getAll("file").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
  if (!files.length) return Response.json({ error: "No files" }, { status: 400 });
  if (files.length > MAX_FILES) return Response.json({ error: `Upload at most ${MAX_FILES} images at a time` }, { status: 400 });

  const results: ({ ok: true; name: string; url: string; width: number; height: number } | { ok: false; name: string; error: string })[] = [];
  for (const f of files) {
    const name = String(f.name || "image").slice(0, 120);
    if (f.size > MAX_UPLOAD_BYTES) {
      results.push({ ok: false, name, error: `Larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB` });
      continue;
    }
    try {
      const img = await storeImage(Buffer.from(await f.arrayBuffer()));
      results.push({ ok: true, name, url: img.url, width: img.width, height: img.height });
    } catch (err) {
      if (err instanceof UploadError) results.push({ ok: false, name, error: err.message });
      else {
        console.error("[upload]", err);
        results.push({ ok: false, name, error: "Could not process this image" });
      }
    }
  }
  return Response.json({ results });
}
