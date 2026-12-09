"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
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
import { useOrder, useOrderDetails, useOrders } from "@/lib/hooks/useOrders";
import { useCreatePayment, useSplitPayment } from "@/lib/hooks/usePayments";
import {
  groupOrderDetailsByAccount,
  useSplitAccountsStore,
} from "@/lib/stores/split-accounts";
import {
  PAYMENT_METHODS,
  paymentCreateSchema,
  splitPaymentSchema,
  type PaymentCreateValues,
  type SplitPaymentValues,
} from "@/lib/schemas/payments";
import { formatAmount } from "@/lib/utils/money";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/payments";
import type { components } from "@/types/api";

interface PaymentFormDialogProps {
  open: boolean;
  directOrderId?: string;
  onOpenChange: (open: boolean) => void;
  onQrCreated: (payment: components["schemas"]["PaymentResponse"]) => void;
}

type PaymentPart = SplitPaymentValues["parts"][number];
type FormMode = "single" | "split";

const EMPTY_PART = (): PaymentPart => ({
  personName: "",
  paymentMethod: "CASH",
  orderDetailIds: [],
});

export function PaymentFormDialog({
  open,
  directOrderId,
  onOpenChange,
  onQrCreated,
}: PaymentFormDialogProps) {
  const [mode, setMode] = useState<FormMode>("single");
  const [partsByOrderId, setPartsByOrderId] = useState<
    Record<string, PaymentPart[]>
  >({});
  const ordersQuery = useOrders({ page: 0, size: 100, sort: ["dateTime,desc"] }, !directOrderId);
  const directOrder = useOrder(open ? directOrderId ?? "" : "");
  const ordersLoading = directOrderId ? directOrder.isLoading : ordersQuery.isLoading;
  const ordersError = directOrderId ? directOrder.isError : ordersQuery.isError;
  const createPayment = useCreatePayment();
  const splitPayment = useSplitPayment();
  const form = useForm<PaymentCreateValues>({
    resolver: zodResolver(paymentCreateSchema),
    defaultValues: { orderId: directOrderId ?? "", paymentMethod: "CASH" },
  });
  const orderId = form.watch("orderId");
  const {
    data: orderDetails = [],
    isLoading: detailsLoading,
    isError: detailsError,
  } = useOrderDetails(mode === "split" ? orderId : "");
  const splitSnapshot = useSplitAccountsStore(
    (state) => state.orderSplitsById[orderId]
  );
  const splitDetails = splitSnapshot
    ? groupOrderDetailsByAccount(splitSnapshot, orderDetails)
    : null;
  const defaultParts =
    splitSnapshot && splitSnapshot.accountCount > 1
      ? Array.from({ length: splitSnapshot.accountCount }, (_, index) => {
          const seatNumber = splitSnapshot.seatNumbers[index];
          return {
            personName:
              seatNumber === null || seatNumber === undefined
                ? `Cuenta ${index + 1}`
                : `Cuenta ${index + 1} · Silla ${seatNumber}`,
            paymentMethod: "CASH" as const,
            orderDetailIds: (splitDetails?.byAccount[index] ?? []).flatMap(
              (detail) => (detail.id ? [detail.id] : [])
            ),
          };
        })
      : [EMPTY_PART(), EMPTY_PART()];
  const parts = partsByOrderId[orderId] ?? defaultParts;
  const orders = (directOrderId
    ? directOrder.data ? [directOrder.data] : []
    : ordersQuery.data?.content ?? []
  ).filter(
    (order) => order.orderStatusName === "SERVED" && order.id
  );
  const isPending = createPayment.isPending || splitPayment.isPending;

  function updateParts(
    update: (current: PaymentPart[]) => PaymentPart[]
  ) {
    setPartsByOrderId((current) => ({
      ...current,
      [orderId]: update(current[orderId] ?? defaultParts),
    }));
  }

  function closeDialog(nextOpen: boolean) {
    if (!nextOpen && !isPending) {
      form.reset({ orderId: directOrderId ?? "", paymentMethod: "CASH" });
      setMode("single");
      setPartsByOrderId({});
    }
    if (nextOpen || !isPending) onOpenChange(nextOpen);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "single") {
      void form.handleSubmit((values) => {
        if (isPending || !orders.some((order) => order.id === values.orderId)) return;
        createPayment.mutate(values, {
          onSuccess: (payment) => {
            onOpenChange(false);
            if (values.paymentMethod === "QR") {
              onQrCreated(payment);
            }
          },
        });
      })();
      return;
    }

    const parsed = splitPaymentSchema.safeParse({ parts });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Revisa las partes del pago");
      return;
    }
    if (!orderId) {
      form.setError("orderId", { message: "Selecciona una orden" });
      return;
    }
    splitPayment.mutate(
      { orderId, body: parsed.data },
      { onSuccess: () => onOpenChange(false) }
    );
  }

  function assignDetail(detailId: string, partIndex: number, assigned: boolean) {
    updateParts((current) =>
      current.map((part, index) => {
        const withoutDetail = part.orderDetailIds.filter((id) => id !== detailId);
        return index === partIndex && assigned
          ? { ...part, orderDetailIds: [...withoutDetail, detailId] }
          : { ...part, orderDetailIds: withoutDetail };
      })
    );
  }

  return (
    <Dialog open={open} onOpenChange={closeDialog}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{directOrderId ? "Cobrar en una sola cuenta" : "Registrar cobro"}</DialogTitle>
          <DialogDescription>
            {directOrderId
              ? "Registra el saldo pendiente del pedido directo."
              : "Registra el saldo pendiente de una orden servida o divide sus líneas entre varias personas."}
          </DialogDescription>
        </DialogHeader>

        {!directOrderId && <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === "single" ? "default" : "outline"}
            onClick={() => setMode("single")}
          >
            Un solo pago
          </Button>
          <Button
            type="button"
            variant={mode === "split" ? "default" : "outline"}
            onClick={() => setMode("split")}
          >
            Dividir cuenta
          </Button>
        </div>}

        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <label htmlFor="payment-order" className="text-sm font-medium">
              Orden servida
            </label>
            {directOrderId ? (
              <p id="payment-order" className="text-sm">
                Pedido #{directOrderId.slice(0, 8)}
                {directOrder.data && ` · ${formatAmount(directOrder.data.total)}`}
              </p>
            ) : <Select
              value={orderId}
              onValueChange={(value) => {
                form.setValue("orderId", value ?? "", {
                  shouldValidate: true,
                });
                setPartsByOrderId({});
              }}
            >
              <SelectTrigger id="payment-order" className="w-full">
                <SelectValue placeholder="Selecciona una orden">
                  {(value: string | null) => {
                    const selectedOrder = orders.find(
                      (order) => order.id === value
                    );
                    if (!selectedOrder) return null;
                    return `Orden #${selectedOrder.id?.slice(0, 8)} · Mesa ${
                      selectedOrder.tableNumber ?? "—"
                    } · ${formatAmount(selectedOrder.total)}`;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {orders.map((order) => (
                  <SelectItem key={order.id} value={order.id!}>
                    Orden #{order.id?.slice(0, 8)} · Mesa {order.tableNumber ?? "—"} ·{" "}
                    {formatAmount(order.total)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>}
            {ordersLoading && (
              <p className="text-xs text-muted-foreground">Cargando órdenes...</p>
            )}
            {ordersError && (
              <p role="alert" className="text-xs text-destructive">
                No se pudieron cargar las órdenes. Intenta nuevamente.
              </p>
            )}
            {!ordersLoading && !ordersError && orders.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {directOrderId
                  ? "El pedido debe estar servido para registrar el cobro."
                  : "No hay órdenes servidas disponibles para cobrar."}
              </p>
            )}
            {form.formState.errors.orderId && (
              <p role="alert" className="text-xs text-destructive">
                {form.formState.errors.orderId.message}
              </p>
            )}
          </div>

          {mode === "single" ? (
            <div className="space-y-2">
              <label htmlFor="payment-method" className="text-sm font-medium">
                Método de pago
              </label>
              <Select
                value={form.watch("paymentMethod")}
                onValueChange={(value) =>
                  form.setValue(
                    "paymentMethod",
                    (value ?? "CASH") as PaymentCreateValues["paymentMethod"]
                  )
                }
              >
                <SelectTrigger id="payment-method" className="w-full">
                  <SelectValue>
                    {(value: string | null) => {
                      const method = PAYMENT_METHODS.find(
                        (candidate) => candidate === value
                      );
                      return method ? PAYMENT_METHOD_LABELS[method] : null;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((method) => (
                    <SelectItem key={method} value={method}>
                      {PAYMENT_METHOD_LABELS[method]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Personas y líneas</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateParts((current) => [...current, EMPTY_PART()])
                  }
                  disabled={detailsLoading}
                >
                  Agregar persona
                </Button>
              </div>
              {splitSnapshot && splitSnapshot.accountCount > 1 && (
                <p className="text-xs text-muted-foreground">
                  Se precargaron las {splitSnapshot.accountCount} cuentas del
                  pedido. Puedes ajustar la asignación antes de cobrar.
                </p>
              )}
              {parts.map((part, index) => (
                <section key={index} className="space-y-3 rounded-lg border p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      aria-label={`Nombre de la persona ${index + 1}`}
                      placeholder={`Persona ${index + 1}`}
                      value={part.personName}
                      disabled={detailsLoading}
                      onChange={(event) =>
                        updateParts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, personName: event.target.value }
                              : item
                          )
                        )
                      }
                    />
                    <Select
                      value={part.paymentMethod}
                      disabled={detailsLoading}
                      onValueChange={(value) =>
                        updateParts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  paymentMethod: (value ??
                                    "CASH") as PaymentPart["paymentMethod"],
                                }
                              : item
                          )
                        )
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {(value: string | null) => {
                            const method = PAYMENT_METHODS.find(
                              (candidate) => candidate === value
                            );
                            return method ? PAYMENT_METHOD_LABELS[method] : null;
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.map((method) => (
                          <SelectItem key={method} value={method}>
                            {PAYMENT_METHOD_LABELS[method]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {parts.length > 2 && (
                    <button
                      type="button"
                      className="text-xs text-destructive hover:underline"
                      disabled={detailsLoading}
                      onClick={() =>
                        updateParts((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index)
                        )
                      }
                    >
                      Quitar persona
                    </button>
                  )}
                  <div className="flex justify-between border-t pt-2 text-sm">
                    <span className="text-muted-foreground">
                      Subtotal asignado
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatAmount(
                        orderDetails.reduce(
                          (total, detail) =>
                            part.orderDetailIds.includes(detail.id ?? "")
                              ? total + (detail.subtotal ?? 0)
                              : total,
                          0
                        )
                      )}
                    </span>
                  </div>
                </section>
              ))}

              {orderId && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Asignar líneas de la orden</p>
                  {detailsLoading ? (
                    <p className="text-sm text-muted-foreground">
                      Cargando líneas...
                    </p>
                  ) : detailsError ? (
                    <p role="alert" className="text-sm text-destructive">
                      No se pudieron cargar las líneas de la orden.
                    </p>
                  ) : orderDetails.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Esta orden no tiene líneas disponibles.
                    </p>
                  ) : (
                    <>
                      {!!splitDetails?.unassigned.length && (
                        <p className="text-xs text-muted-foreground">
                          Algunas líneas no coinciden con la distribución
                          guardada. Asígnalas manualmente.
                        </p>
                      )}
                      {orderDetails.map((detail) => (
                        <div
                          key={detail.id}
                          className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <p className="text-sm">
                            {detail.quantity} × {detail.dishName ?? "Plato"}{" "}
                            <span className="text-muted-foreground">
                              ({formatAmount(detail.subtotal)})
                            </span>
                          </p>
                          <Select
                            value={
                              parts.find((part) =>
                                part.orderDetailIds.includes(detail.id ?? "")
                              )
                                ? String(
                                    parts.findIndex((part) =>
                                      part.orderDetailIds.includes(
                                        detail.id ?? ""
                                      )
                                    )
                                  )
                                : "UNASSIGNED"
                            }
                            onValueChange={(value) => {
                              if (!detail.id) return;
                              if (value === "UNASSIGNED") {
                                assignDetail(detail.id, -1, false);
                              } else {
                                assignDetail(detail.id, Number(value), true);
                              }
                            }}
                          >
                            <SelectTrigger
                              className="w-full sm:w-48"
                              aria-label={`Asignar ${detail.dishName ?? "línea"}`}
                              disabled={detailsLoading || detailsError}
                            >
                              <SelectValue>
                                {(value: string | null) => {
                                  if (value === "UNASSIGNED") return "Sin asignar";
                                  const partIndex = parts.findIndex(
                                    (_, index) => String(index) === value
                                  );
                                  if (partIndex < 0) return null;
                                  return (
                                    parts[partIndex].personName.trim() ||
                                    `Persona ${partIndex + 1}`
                                  );
                                }}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="UNASSIGNED">
                                Sin asignar
                              </SelectItem>
                              {parts.map((item, itemIndex) => (
                                <SelectItem
                                  key={itemIndex}
                                  value={String(itemIndex)}
                                >
                                  {item.personName.trim() ||
                                    `Persona ${itemIndex + 1}`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => closeDialog(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={
                isPending ||
                ordersLoading ||
                ordersError ||
                !orders.length ||
                (mode === "split" && (detailsLoading || detailsError))
              }
            >
              {isPending ? "Procesando..." : mode === "split" ? "Dividir cuenta" : "Crear cobro"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
