"use client";

import { useEffect } from "react";

import { Button, LinkButton } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Surface the failure to the server logs / monitoring in production.
    console.error(error);
  }, [error]);

  return (
    <div className="container-x flex flex-col items-center py-24 text-center md:py-32" role="alert">
      <p className="eyebrow mb-3">Something went wrong</p>
      <h1 className="heading-display text-[2.2rem] leading-tight md:text-[2.75rem]">This page didn&apos;t load properly</h1>
      <p className="mt-3 max-w-md text-muted">
        It&apos;s on our side, not yours. Try again — your bag and wishlist are safe.
        {error.digest && <span className="mt-2 block text-xs">Reference: {error.digest}</span>}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/" variant="outline">
          Back to home
        </LinkButton>
      </div>
    </div>
  );
}
