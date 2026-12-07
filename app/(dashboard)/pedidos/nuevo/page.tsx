"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { useCajaOperational } from "@/lib/hooks/useCaja";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRestaurantTables, useTableSeats } from "@/lib/hooks/useTables";
import { useOrderCatalog } from "@/lib/hooks/useMenus";
import { useCreateOrder } from "@/lib/hooks/useOrders";
import { useRestaurantSeatStore } from "@/lib/stores/restaurant_seat";
import { useSplitAccountsStore } from "@/lib/stores/split-accounts";
import { formatAmount } from "@/lib/utils/money";
import type { components } from "@/types/api";

type OrderDetailCreateRequest = components["schemas"]["OrderDetailCreateRequest"];
type SeatResponse = components["schemas"]["SeatResponse"];

const EMPTY_SEAT_IDS: string[] = [];
const EMPTY_SEATS: SeatResponse[] = [];

function NuevoPedidoView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectTable =
    searchParams.get("tableId") ?? searchParams.get("table") ?? undefined;

  const tablesQuery = useRestaurantTables();
  const tables = tablesQuery.data ?? [];
  const { catalog, isLoading } = useOrderCatalog();
  const createOrder = useCreateOrder();
  const caja = useCajaOperational();
  const canOperate = caja.data === true && !caja.isError;

  const [tableId, setTableId] = useState<string | undefined>(preselectTable);
  const seatsQuery = useTableSeats(tableId ?? "");
  const selectedSeatIds = useRestaurantSeatStore(
    (state) => state.selectedSeatIdsByTable[tableId ?? ""] ?? EMPTY_SEAT_IDS
  );
  const setSelectedSeatIds = useRestaurantSeatStore(
    (state) => state.setSelectedSeatIds
  );
  const accountCount = useSplitAccountsStore((state) => state.accountCount);
  const accountLines = useSplitAccountsStore(
    (state) => state.linesByAccount
  );
  const setSplitAccountCount = useSplitAccountsStore(
    (state) => state.setAccountCount
  );
  const addDishToAccount = useSplitAccountsStore((state) => state.addDish);
  const updateAccountQuantity = useSplitAccountsStore(
    (state) => state.updateQuantity
  );
  const resetSplitAccounts = useSplitAccountsStore((state) => state.reset);
  const saveOrderSplit = useSplitAccountsStore(
    (state) => state.saveOrderSplit
  );

  const [notes, setNotes] = useState("");
  const [dismissedSplitTableId, setDismissedSplitTableId] = useState<
    string | null
  >(null);
  const [activeAccount, setActiveAccount] = useState<number | null>(null);
  const [newDishId, setNewDishId] = useState<string | null>(null);
  const [newDishQuantity, setNewDishQuantity] = useState(1);

  const dishes = catalog.filter((dish) => dish.available !== false);
  const seats = seatsQuery.data ?? EMPTY_SEATS;
  const occupiedSeatIds = useMemo(
    () =>
      seats.flatMap((seat) =>
        seat.occupied && seat.id ? [seat.id] : []
      ),
    [seats]
  );
  const selectedSeats = useMemo(
    () => seats.filter((seat) => !!seat.id && selectedSeatIds.includes(seat.id)),
    [seats, selectedSeatIds]
  );
  const maxAccountCount = Math.max(1, selectedSeats.length);
  const seatSelectionReady =
    !tableId ||
    (seatsQuery.isSuccess &&
      occupiedSeatIds.length === selectedSeatIds.length &&
      occupiedSeatIds.every((id) => selectedSeatIds.includes(id)));
  const splitDialogOpen =
    !!tableId && seatSelectionReady && dismissedSplitTableId !== tableId;
  const accountIndices = useMemo(
    () => Array.from({ length: accountCount }, (_, index) => index),
    [accountCount]
  );
  const accountTotals = useMemo(
    () =>
      accountIndices.map((accountIndex) =>
        Object.entries(accountLines[accountIndex] ?? {}).reduce(
          (subtotal, [dishId, quantity]) => {
            const dish = catalog.find((item) => item.id === dishId);
            return subtotal + quantity * (dish?.sellingPrice ?? 0);
          },
          0
        )
      ),
    [accountIndices, accountLines, catalog]
  );
  const total = accountTotals.reduce((subtotal, accountTotal) => subtotal + accountTotal, 0);
  const totalLines = accountIndices.reduce(
    (count, accountIndex) =>
      count + Object.keys(accountLines[accountIndex] ?? {}).length,
    0
  );
  useEffect(() => {
    if (!tableId || !seatsQuery.isSuccess) return;
    setSelectedSeatIds(tableId, occupiedSeatIds);
  }, [
    tableId,
    seatsQuery.isSuccess,
    occupiedSeatIds,
    setSelectedSeatIds,
  ]);

  useEffect(() => () => resetSplitAccounts(), [resetSplitAccounts]);

  const changeAccountCount = (value: number) => {
    setSplitAccountCount(value, maxAccountCount);
  };

  const changeTable = (nextTableId: string | undefined) => {
    if (nextTableId === tableId) return;
    setTableId(nextTableId);
    setDismissedSplitTableId(null);
    resetSplitAccounts();
    setNotes("");
  };

  const addDish = (accountIndex: number, dishId: string, quantity: number) => {
    addDishToAccount(accountIndex, dishId, quantity);
  };

  const submit = () => {
    if (!canOperate) return;
    if (!tableId) {
      toast.error("Selecciona una mesa");
      return;
    }
    if (seatsQuery.isError || !seatSelectionReady) {
      toast.error("Espera a que se carguen las sillas de la mesa");
      return;
    }
    if (accountCount > maxAccountCount) {
      toast.error("La cantidad de cuentas supera las sillas ocupadas");
      return;
    }

    const details: OrderDetailCreateRequest[] = accountIndices.flatMap(
      (accountIndex) =>
        Object.entries(accountLines[accountIndex] ?? {}).map(
          ([dishId, quantity]) => ({ dishId, quantity })
        )
    );
    if (details.length === 0) {
      toast.error("Agrega al menos un plato");
      return;
    }

    createOrder.mutate(
      { tableId, notes: notes.trim() || undefined, details },
      {
        onSuccess: (order) => {
          if (accountCount > 1 && order.id) {
            saveOrderSplit(
              order.id,
              selectedSeats
                .slice(0, accountCount)
                .map((seat) => seat.number ?? null)
            );
          }
          router.push("/pedidos");
        },
      }
    );
  };

  const openAddDish = (accountIndex: number) => {
    setActiveAccount(accountIndex);
    setNewDishId(null);
    setNewDishQuantity(1);
  };

  const addSelectedDish = () => {
    if (activeAccount === null || !newDishId) return;
    addDish(activeAccount, newDishId, newDishQuantity);
    setActiveAccount(null);
  };

  const closeSplitDialog = () => {
    if (tableId) setDismissedSplitTableId(tableId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            nativeButton={false}
            render={<Link href="/pedidos" />}
            aria-label="Volver a pedidos"
          >
            <ArrowLeft />
          </Button>
          <div>
            <h1 className="font-title text-2xl text-foreground">Nuevo pedido</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Una sola orden para la mesa; las cuentas se organizan visualmente.
            </p>
          </div>
        </div>
        <Button
          onClick={submit}
          disabled={!canOperate || createOrder.isPending}
          data-icon="inline-start"
        >
          <Plus />
          {createOrder.isPending ? "Creando..." : "Crear pedido"}
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-4 p-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="order-table">Mesa</Label>
            <Select
              value={tableId ?? null}
              onValueChange={(value) => changeTable(value ?? undefined)}
            >
              <SelectTrigger className="w-full" id="order-table">
                <SelectValue placeholder="Selecciona la mesa">
                  {(value: string | null) => {
                    const table = tables.find((item) => item.id === value);
                    if (table) return `Mesa ${table.number}`;
                    if (value) {
                      return tablesQuery.isLoading
                        ? "Cargando mesa..."
                        : "Mesa no encontrada";
                    }
                    return null;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {tables.map((table) => (
                  <SelectItem key={table.id} value={table.id}>
                    Mesa {table.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="order-notes">Notas para la cocina</Label>
            <Input
              id="order-notes"
              placeholder="Opcional"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-2">
            <span className="text-sm text-muted-foreground">
              Sillas ocupadas seleccionadas: {selectedSeats.length}
            </span>
            {selectedSeats.map((seat) => (
              <span
                key={seat.id}
                className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground"
              >
                Silla {seat.number ?? "—"}
              </span>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDismissedSplitTableId(null)}
              disabled={!tableId || !seatSelectionReady}
              className="md:ml-auto"
            >
              Dividir cuentas
            </Button>
          </div>
        </CardContent>
      </Card>

      {seatsQuery.isLoading && tableId && (
        <p className="text-sm text-muted-foreground">
          Cargando las sillas de la mesa...
        </p>
      )}
      {seatsQuery.isError && tableId && (
        <p role="alert" className="text-sm text-destructive">
          No se pudieron cargar las sillas. Actualiza la página o selecciona
          otra mesa antes de crear el pedido.
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Cargando platos...</p>
      ) : dishes.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            No hay platos disponibles en el menú activo.
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div
            className="grid items-start gap-4"
            style={{
              gridTemplateColumns: `repeat(${accountCount}, minmax(260px, 1fr))`,
              minWidth: `${accountCount * 260}px`,
            }}
          >
            {accountIndices.map((accountIndex) => {
              const seat = selectedSeats[accountIndex];
              const lines = Object.entries(accountLines[accountIndex] ?? {});

              return (
                <Card key={accountIndex} className="min-w-0">
                  <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                    <div>
                      <CardTitle className="font-title text-lg text-foreground">
                        Cuenta {accountIndex + 1}
                      </CardTitle>
                      {seat && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Silla {seat.number ?? "—"}
                        </p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openAddDish(accountIndex)}
                      data-icon="inline-start"
                    >
                      <Plus />
                      Agregar plato
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {lines.length === 0 ? (
                      <p className="py-4 text-center text-sm text-muted-foreground">
                        Aún no agregas platos a esta cuenta.
                      </p>
                    ) : (
                      <ul className="divide-y">
                        {lines.map(([dishId, quantity]) => {
                          const dish = catalog.find(
                            (item) => item.id === dishId
                          );
                          if (!dish) return null;

                          return (
                            <li
                              key={dishId}
                              className="flex items-center justify-between gap-2 py-2"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">
                                  {dish.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatAmount(dish.sellingPrice)}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <Button
                                  variant="outline"
                                  size="icon-xs"
                                  aria-label={`Quitar ${dish.name} de la cuenta ${accountIndex + 1}`}
                                  onClick={() =>
                                    updateAccountQuantity(accountIndex, dishId, -1)
                                  }
                                >
                                  <Minus />
                                </Button>
                                <span
                                  className="w-7 text-center text-sm font-medium tabular-nums"
                                  aria-live="polite"
                                >
                                  {quantity}
                                </span>
                                <Button
                                  variant="outline"
                                  size="icon-xs"
                                  aria-label={`Agregar ${dish.name} a la cuenta ${accountIndex + 1}`}
                                  onClick={() =>
                                    updateAccountQuantity(accountIndex, dishId, 1)
                                  }
                                >
                                  <Plus />
                                </Button>
                              </div>
                              <span className="shrink-0 text-sm tabular-nums">
                                {formatAmount(
                                  quantity * (dish.sellingPrice ?? 0)
                                )}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <div className="flex items-center justify-between border-t pt-3">
                      <span className="text-sm text-muted-foreground">
                        Subtotal
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatAmount(accountTotals[accountIndex] ?? 0)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <p className="font-title text-lg text-foreground">
              Total del pedido · {totalLines} líneas
            </p>
            <p className="text-sm text-muted-foreground">
              Se creará un solo pedido con los platos de todas las cuentas.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-xl font-semibold tabular-nums text-foreground">
              {formatAmount(total)}
            </p>
            <Button
              size="lg"
              onClick={submit}
              disabled={!canOperate || createOrder.isPending}
            >
              {createOrder.isPending ? "Creando..." : "Crear pedido"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={splitDialogOpen}
        onOpenChange={(open) => {
          if (!open) closeSplitDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-title text-xl text-foreground">
              ¿Quieres dividir las cuentas?
            </DialogTitle>
            <DialogDescription>
              Elige cuántas cuentas visuales usar. El pedido seguirá siendo
              único y solo puedes dividirlo hasta el número de sillas ocupadas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">
                Sillas ocupadas seleccionadas ({selectedSeats.length})
              </p>
              {selectedSeats.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No hay sillas ocupadas; puedes usar una sola cuenta.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selectedSeats.map((seat) => (
                    <span
                      key={seat.id}
                      className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground"
                    >
                      Silla {seat.number ?? "—"}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="split-account-count">
                ¿En cuántas cuentas quieres dividir?
              </Label>
              <Input
                id="split-account-count"
                type="number"
                min={1}
                max={maxAccountCount}
                value={accountCount}
                onChange={(event) =>
                  changeAccountCount(Number(event.target.value))
                }
              />
              <p className="text-xs text-muted-foreground">
                Máximo: {maxAccountCount}{" "}
                {maxAccountCount === 1 ? "cuenta" : "cuentas"}.
              </p>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              onClick={() => {
                changeAccountCount(1);
                closeSplitDialog();
              }}
            >
              Una sola cuenta
            </Button>
            <Button onClick={closeSplitDialog}>
              Continuar con {accountCount}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={activeAccount !== null}
        onOpenChange={(open) => {
          if (!open) setActiveAccount(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-title text-xl text-foreground">
              Agregar plato a Cuenta{" "}
              {activeAccount === null ? "" : activeAccount + 1}
            </DialogTitle>
            <DialogDescription>
              Elige un plato del menú activo y su cantidad.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="account-dish">Plato</Label>
              <Select
                value={newDishId}
                onValueChange={(value) => setNewDishId(value)}
              >
                <SelectTrigger className="w-full" id="account-dish">
                  <SelectValue
                    placeholder={
                      isLoading ? "Cargando platos..." : "Selecciona un plato"
                    }
                  >
                    {(value: string | null) => {
                      const dish = dishes.find((item) => item.id === value);
                      return dish
                        ? `${dish.name} · ${formatAmount(dish.sellingPrice)}`
                        : null;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {dishes.length === 0 ? (
                    <SelectItem value="__empty__" disabled>
                      No hay platos disponibles
                    </SelectItem>
                  ) : (
                    dishes.map((dish) => (
                      <SelectItem key={dish.id} value={dish.id}>
                        {dish.name} · {formatAmount(dish.sellingPrice)}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-dish-quantity">Cantidad</Label>
              <Input
                id="account-dish-quantity"
                type="number"
                min={1}
                value={newDishQuantity}
                onChange={(event) =>
                  setNewDishQuantity(
                    Math.max(1, Number(event.target.value) || 1)
                  )
                }
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              onClick={() => setActiveAccount(null)}
            >
              Cancelar
            </Button>
            <Button
              disabled={!newDishId || isLoading}
              onClick={addSelectedDish}
            >
              Agregar a la cuenta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function NuevoPedidoPage() {
  return (
    <Suspense fallback={null}>
      <NuevoPedidoView />
    </Suspense>
  );
}
