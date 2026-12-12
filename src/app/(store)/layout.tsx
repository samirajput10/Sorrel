import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { Overlays } from "@/components/layout/overlays";

/** Storefront chrome. The admin area (/admin) has its own layout. */
export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
      <Overlays />
    </>
  );
}
