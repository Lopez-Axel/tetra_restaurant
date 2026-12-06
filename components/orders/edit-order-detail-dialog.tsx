"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOrderCatalog } from "@/lib/hooks/useMenus";
import { useUpdateOrderDetail } from "@/lib/hooks/useOrders";
import { formatAmount } from "@/lib/utils/money";
import type { components } from "@/types/api";

type OrderDetailResponse = components["schemas"]["OrderDetailResponse"];

interface EditOrderDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  detail: OrderDetailResponse | null;
}

export function EditOrderDetailDialog({
  open,
  onOpenChange,
  detail,
}: EditOrderDetailDialogProps) {
  const { catalog, isLoading, isError } = useOrderCatalog();
  const updateDetail = useUpdateOrderDetail();
  const [dishId, setDishId] = useState("");
  const [quantity, setQuantity] = useState(String(detail?.quantity ?? 1));

  const availableDishes = catalog.filter(
    (dish) => dish.available !== false && dish.id !== detail?.dishId
  );
  const parsedQuantity = Number(quantity);
  const validQuantity =
    /^\d+$/.test(quantity.trim()) &&
    Number.isSafeInteger(parsedQuantity) &&
    parsedQuantity > 0;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail?.id || !dishId || !validQuantity) return;
    updateDetail.mutate(
      {
        id: detail.id,
        body: { dishId, quantity: parsedQuantity },
      },
      { onSuccess: () => onOpenChange(false) }
    );
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && updateDetail.isPending) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-title text-xl text-foreground">
            Cambiar plato de la línea
          </DialogTitle>
          <DialogDescription>
            Elige un plato diferente. También puedes ajustar la cantidad.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <label htmlFor="edit-order-detail-dish" className="text-sm font-medium">
              Plato nuevo
            </label>
            <Select value={dishId} onValueChange={(value) => setDishId(value ?? "")}>
              <SelectTrigger id="edit-order-detail-dish" className="w-full">
                <SelectValue placeholder="Selecciona otro plato">
                  {(value: string | null) => {
                    const selected = availableDishes.find(
                      (dish) => dish.id === value
                    );
                    return selected
                      ? `${selected.name} · ${formatAmount(selected.sellingPrice)}`
                      : null;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {isLoading ? (
                  <SelectItem value="__loading__" disabled>
                    Cargando platos...
                  </SelectItem>
                ) : availableDishes.length === 0 ? (
                  <SelectItem value="__empty__" disabled>
                    No hay otros platos disponibles
                  </SelectItem>
                ) : (
                  availableDishes.map((dish) => (
                    <SelectItem key={dish.id} value={dish.id}>
                      {dish.name} · {formatAmount(dish.sellingPrice)}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {isError && (
              <p role="alert" className="text-xs text-destructive">
                No se pudo cargar el catálogo de platos.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <label htmlFor="edit-order-detail-quantity" className="text-sm font-medium">
              Cantidad
            </label>
            <Input
              id="edit-order-detail-quantity"
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              aria-invalid={quantity !== "" && !validQuantity}
            />
            {quantity !== "" && !validQuantity && (
              <p role="alert" className="text-xs text-destructive">
                Ingresa una cantidad entera mayor a cero.
              </p>
            )}
          </div>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={updateDetail.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={
                !dishId ||
                !validQuantity ||
                isLoading ||
                isError ||
                updateDetail.isPending
              }
            >
              {updateDetail.isPending ? "Guardando..." : "Actualizar línea"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
