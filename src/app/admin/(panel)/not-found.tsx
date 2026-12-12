import { LinkButton } from "@/components/ui/button";

export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-xl font-medium">Not found</h1>
      <p className="mt-2 text-sm text-muted">This record doesn&apos;t exist or was deleted.</p>
      <LinkButton href="/admin" variant="outline" className="mt-6">
        Back to dashboard
      </LinkButton>
    </div>
  );
}
