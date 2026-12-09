import { MenuItemCard } from "@/components/menu/menu-item-card";
import type { Dish } from "@/lib/utils/dishes";

interface MenuSection {
  id: string;
  name?: string;
  description?: string;
  dishes: Array<Dish & { id: string }>;
}

export function MenuCatalog({ menus }: { menus: MenuSection[] }) {
  return (
    <>
      <nav aria-label="Menús de la carta" className="sticky top-14 z-20 border-y border-border bg-background/95 backdrop-blur">
        <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3 sm:px-6">
          {menus.map((menu) => (
            <li key={menu.id} className="shrink-0">
              <a href={`#menu-${menu.id}`} className="block rounded-full border px-4 py-1.5 text-sm font-medium hover:border-primary hover:bg-muted">
                {menu.name || "Menú"}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mx-auto w-full max-w-6xl space-y-12 px-4 py-8 sm:px-6">
        {menus.map((menu) => (
          <section key={menu.id} id={`menu-${menu.id}`} className="scroll-mt-32" aria-labelledby={`titulo-${menu.id}`}>
            <div className="mb-5 space-y-2 border-b border-border pb-4">
              <h2 id={`titulo-${menu.id}`} className="font-title text-3xl">{menu.name || "Menú"}</h2>
              {menu.description && <p className="text-sm text-muted-foreground">{menu.description}</p>}
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {menu.dishes.map((dish) => <MenuItemCard key={dish.id} dish={dish} />)}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
