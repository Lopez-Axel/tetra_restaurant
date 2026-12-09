import { DishImage } from "@/components/dishes/dish-image";
import { MenuBadge } from "@/components/menu/menu-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatAmount } from "@/lib/utils/money";
import type { Dish } from "@/lib/utils/dishes";

export function MenuItemCard({ dish }: { dish: Dish }) {
  const name = dish.name?.trim() || "Plato";

  return (
    <Card className="group h-full gap-0 overflow-hidden border-border/70 py-0 transition-colors hover:border-primary/40">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        <DishImage
          src={dish.imageUrl}
          alt={name}
          sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
          imageClassName="motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
        />
        {dish.available === false && (
          <MenuBadge className="absolute top-3 right-3 bg-background text-foreground">No disponible</MenuBadge>
        )}
      </div>
      <CardContent className="flex flex-1 flex-col gap-3 p-5">
        {dish.categoryName && (
          <p className="font-subtitle text-xs font-medium uppercase tracking-wider text-muted-foreground">{dish.categoryName}</p>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="font-title text-xl leading-snug">{name}</h3>
          <p className="font-semibold whitespace-nowrap text-primary tabular-nums">
            {dish.sellingPrice == null ? "Precio no disponible" : formatAmount(dish.sellingPrice)}
          </p>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {dish.description?.trim() || "Descripción pendiente"}
        </p>
      </CardContent>
    </Card>
  );
}
