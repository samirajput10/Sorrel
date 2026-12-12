"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

function Watcher({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const last = useRef(pathname);
  useEffect(() => {
    if (pathname !== last.current) {
      last.current = pathname;
      onNavigate();
    }
  }, [pathname, onNavigate]);
  return null;
}

/**
 * Calls `onNavigate` after client-side route changes. The pathname is
 * request data, so it is read inside its own Suspense boundary to keep the
 * surrounding shell prerenderable.
 */
export function OnNavigate({ onNavigate }: { onNavigate: () => void }) {
  return (
    <Suspense fallback={null}>
      <Watcher onNavigate={onNavigate} />
    </Suspense>
  );
}
