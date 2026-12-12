"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";

import { Button, LinkButton } from "@/components/ui/button";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fbeceb] text-danger">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-xl font-medium">This page couldn&apos;t load</h1>
      <p className="mt-2 text-sm text-muted">
        Something went wrong while loading data. Nothing was changed. Try again, and if it keeps happening check the server logs
        {error.digest ? ` (reference ${error.digest})` : ""}.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/admin" variant="outline">
          Dashboard
        </LinkButton>
      </div>
    </div>
  );
}
