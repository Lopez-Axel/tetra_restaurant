"use client";

import Link from "next/link";
import { BrandWordmark } from "@/components/brand/brand-wordmark";
import { MenuCatalog } from "@/components/menu/menu-catalog";
import { Button } from "@/components/ui/button";
import { useOrderCatalog } from "@/lib/hooks/useMenus";
import { useAuthStore } from "@/lib/stores/auth";

export default function MenuPage() {
  const hydrated = useAuthStore((state) => state.hasHydrated);
  const token = useAuthStore((state) => state.accessToken);
  const signedIn = hydrated && !!token;
  const catalog = useOrderCatalog(signedIn);
  const menus = catalog.menuSections.filter((menu) => menu.dishes.length > 0);

  return (
    <div className="min-h-dvh bg-background pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pb-24">
      <header className="sticky top-0 z-30 border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
        <nav aria-label="Navegación principal" className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/menu" aria-label="Inicio de la carta" className="font-title text-xl">
            <BrandWordmark accentClassName="text-hub-electric-soft" />
          </Link>
          {hydrated && (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={signedIn ? "/" : "/login?destino=menu"} />}
            >
              {signedIn ? "Ir a la aplicación" : "Iniciar sesión"}
            </Button>
          )}
        </nav>
      </header>
      <main>
        <div className="border-b border-border bg-muted/40 px-4 py-8 text-center sm:py-16">
          <h1 className="font-title text-3xl sm:text-6xl">Nuestra carta</h1>
        </div>
        {!hydrated || (signedIn && catalog.isLoading) ? (
          <p role="status" className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">Cargando la carta…</p>
        ) : !signedIn ? (
          <p className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">Inicia sesión para consultar los menús activos.</p>
        ) : catalog.isError ? (
          <div className="mx-auto max-w-6xl space-y-3 px-4 py-8">
            <p role="alert" className="text-sm text-destructive">No se pudo cargar la carta.</p>
            <Button variant="outline" onClick={() => void catalog.retry()}>Reintentar</Button>
          </div>
        ) : menus.length === 0 ? (
          <p className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">Aún no hay platos en los menús activos.</p>
        ) : (
          <MenuCatalog menus={menus} />
        )}
      </main>
    </div>
  );
}
