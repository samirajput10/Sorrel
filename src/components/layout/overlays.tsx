"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { Toaster } from "@/components/ui/toaster";
import { useUI } from "@/lib/client/ui";

const loadCart = () => import("@/components/cart/cart-drawer");
const loadSearch = () => import("@/components/search/search-dialog");
const CartDrawer = dynamic(loadCart, { ssr: false });
const SearchDialog = dynamic(loadSearch, { ssr: false });

/**
 * Global overlays. The cart drawer and search dialog are code-split and only
 * mounted after first use; their chunks are warmed up when the browser is idle.
 */
export function Overlays() {
  const cartOpen = useUI((s) => s.cartOpen);
  const searchOpen = useUI((s) => s.searchOpen);
  const [cartMounted, setCartMounted] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  if (cartOpen && !cartMounted) setCartMounted(true);
  if (searchOpen && !searchMounted) setSearchMounted(true);

  useEffect(() => {
    const warm = () => {
      void loadCart();
      void loadSearch();
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(warm, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(warm, 2500);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      {cartMounted && <CartDrawer />}
      {searchMounted && <SearchDialog />}
      <Toaster />
    </>
  );
}
