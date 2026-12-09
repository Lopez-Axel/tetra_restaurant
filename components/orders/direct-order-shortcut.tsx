"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Minus, Plus, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useCajaOperational } from "@/lib/hooks/useCaja";
import { useOrderCatalog } from "@/lib/hooks/useMenus";
import { useCreateOrder, useOrder } from "@/lib/hooks/useOrders";
import { getErrorMessage } from "@/lib/utils/errors";
import { formatAmount } from "@/lib/utils/money";

export function DirectOrderShortcut({ authenticated, canCharge, title }: { authenticated: boolean; canCharge: boolean; title: string }) {
  const [open, setOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const submitting = useRef(false);
  const menu = useOrderCatalog(open && authenticated);
  const caja = useCajaOperational(open && authenticated);
  const create = useCreateOrder();
  const created = create.data;
  const order = useOrder(open && canCharge ? created?.id ?? "" : "", 5000);
  const status = order.data?.orderStatusName ?? created?.orderStatusName;
  const dishes = menu.catalog.flatMap((dish) =>
    dish.available === true && typeof dish.sellingPrice === "number"
      ? [{ ...dish, price: dish.sellingPrice, quantity: quantities[dish.id] ?? 0 }]
      : []
  );
  const selected = dishes.filter((dish) => dish.quantity > 0);
  const total = selected.reduce((sum, dish) => sum + Math.round(dish.price * 100) * dish.quantity, 0) / 100;
  const count = selected.reduce((sum, dish) => sum + dish.quantity, 0);
  const unavailableCount = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0) - count;
  const canOperate = caja.data === true && !caja.isError;
  const canSubmit = canOperate && !created && !create.isPending && !menu.isError && !menu.isLoading && count > 0 && unavailableCount === 0;

  function changeQuantity(id: string, change: number) {
    setQuantities((current) => ({ ...current, [id]: Math.max(0, (current[id] ?? 0) + change) }));
  }

  async function submit() {
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    try {
      await create.mutateAsync({
        tableId: null,
        details: selected.map(({ id, quantity }) => ({ dishId: id, quantity })),
      });
      setQuantities({});
    } catch {
      // El estado de la mutación muestra el error y conserva la selección.
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={<Button className="h-11 shadow-lg" />}
      >
        <ShoppingCart aria-hidden="true" />
        {title}{count > 0 && !created ? ` (${count})` : ""}
      </SheetTrigger>
      <SheetContent side="right" onSwipeClose={() => setOpen(false)} className="w-md max-w-full">
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="font-title text-xl">{title}</SheetTitle>
          <SheetDescription>Selecciona platos del menú activo para pedir sin mesa.</SheetDescription>
        </SheetHeader>
        {!authenticated ? (
          <div className="space-y-3 p-4">
            <p className="text-sm">Inicia sesión para crear un pedido.</p>
            <Button render={<Link href="/login?destino=menu" />} onClick={() => setOpen(false)}>Iniciar sesión</Button>
          </div>
        ) : created ? (
          <div className="space-y-4 touch-pan-y overflow-y-auto overscroll-contain p-3 sm:p-4">
            <div role="status" className="space-y-2 rounded-lg border bg-muted p-4">
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                Pedido confirmado {created.id && `#${created.id.slice(0, 8)}`}
              </p>
              <p className="text-sm">Total {formatAmount(order.data?.total ?? created.total)}</p>
            </div>
            {canCharge && status === "SERVED" && created.id && canOperate ? (
              <Button render={<Link href={`/pagos?pedido=${encodeURIComponent(created.id)}`} />} onClick={() => setOpen(false)}>
                Cobrar en una sola cuenta
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                {status === "CLOSED" ? "Pedido cerrado." :
                  status === "CANCELLED" ? "Pedido cancelado." :
                  canCharge && status === "SERVED" ? "Verifica que la caja esté abierta para registrar el cobro." :
                  canCharge ? "El cobro en una sola cuenta estará disponible cuando el pedido esté servido." :
                  "El personal puede cobrar el pedido en una sola cuenta cuando esté servido."}
              </p>
            )}
            {order.isError && <p role="alert" className="text-sm text-destructive">No se pudo consultar el estado del pedido.</p>}
            <Button variant="outline" onClick={() => create.reset()}>Nuevo pedido</Button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-3 sm:p-4">
              {menu.isLoading ? (
                <p role="status" className="text-sm text-muted-foreground">Cargando el menú…</p>
              ) : menu.isError ? (
                <p role="alert" className="text-sm text-destructive">No se pudo cargar el menú. Cierra y vuelve a abrir el panel para reintentar.</p>
              ) : dishes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay platos disponibles en el menú activo.</p>
              ) : (
                <ul className="divide-y">
                  {dishes.map(({ id, name, price, quantity }) => (
                    <li key={id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">{name}</p>
                        <p className="text-sm text-muted-foreground">{formatAmount(price)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button variant="outline" size="icon-sm" aria-label={`Quitar una unidad de ${name}`} disabled={!quantity || create.isPending} onClick={() => changeQuantity(id, -1)}>
                          <Minus />
                        </Button>
                        <span className="min-w-5 text-center text-sm tabular-nums" aria-label={`Cantidad de ${name}: ${quantity}`}>{quantity}</span>
                        <Button variant="outline" size="icon-sm" aria-label={`Agregar una unidad de ${name}`} disabled={create.isPending} onClick={() => changeQuantity(id, 1)}>
                          <Plus />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <SheetFooter className="border-t">
              <div className="flex justify-between gap-3 font-medium" aria-live="polite">
                <span>Total</span>
                <span className="tabular-nums">{formatAmount(total)}</span>
              </div>
              {caja.isError || caja.data === false ? (
                <p role="status" className="text-sm text-muted-foreground">
                  {caja.isError ? "No se pudo verificar el estado de caja." : "La caja está cerrada."}
                </p>
              ) : caja.isLoading && <p role="status" className="text-sm text-muted-foreground">Verificando la caja…</p>}
              {!menu.isLoading && !menu.isError && unavailableCount > 0 && (
                <div role="status" className="flex flex-wrap items-center gap-2 text-sm">
                  <p>Algunos platos de tu selección ya no están disponibles.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setQuantities(Object.fromEntries(selected.map(({ id, quantity }) => [id, quantity])))}
                  >
                    Retirar platos no disponibles
                  </Button>
                </div>
              )}
              {create.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {getErrorMessage(create.error, "No se pudo crear el pedido")}
                </p>
              )}
              <Button disabled={!canSubmit} onClick={() => void submit()}>
                {create.isPending ? "Confirmando…" : "Confirmar pedido"}
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
