"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Minus, Pencil, Plus, PlusCircle, Trash2 } from "lucide-react";
import { useCajaOperational } from "@/lib/hooks/useCaja";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { ChangeOrderStatusDialog } from "@/components/orders/change-order-status-dialog";
import { AddDishDialog } from "@/components/orders/add-dish-dialog";
import { EditOrderDetailDialog } from "@/components/orders/edit-order-detail-dialog";
import { ConfirmDialog } from "@/components/tables/confirm-dialog";
import {
  useDecreaseOrderDetailQuantity,
  useDeleteOrderDetail,
  useDeleteOrder,
  useIncreaseOrderDetailQuantity,
  useOrder,
  useOrderDetails,
  useUpdateOrderStatus,
} from "@/lib/hooks/useOrders";
import { useOrderStatusStream } from "@/lib/hooks/useOrderStatusStream";
import { useAuthStore } from "@/lib/stores/auth";
import {
  groupOrderDetailsByAccount,
  useSplitAccountsStore,
} from "@/lib/stores/split-accounts";
import { formatDateTime } from "@/lib/utils/dates";
import { formatAmount } from "@/lib/utils/money";
import { isOpenOrder, orderStatusActions } from "@/lib/utils/order-status";
import type { components } from "@/types/api";

type OrderDetailResponse = components["schemas"]["OrderDetailResponse"];

export default function PedidoDetallePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = typeof params.id === "string" ? params.id : params.id?.[0] ?? "";

  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "ADMIN";
  const caja = useCajaOperational();
  const canOperate = caja.data === true && !caja.isError;
  const splitSnapshot = useSplitAccountsStore(
    (state) => state.orderSplitsById[id]
  );
  const assignOrderDetailToAccount = useSplitAccountsStore(
    (state) => state.assignOrderDetailToAccount
  );
  const removeOrderDetailFromAccount = useSplitAccountsStore(
    (state) => state.removeOrderDetailFromAccount
  );
  const removeOrderSplit = useSplitAccountsStore(
    (state) => state.removeOrderSplit
  );

  const orderQuery = useOrder(id);
  const detailsQuery = useOrderDetails(id);
  const updateStatus = useUpdateOrderStatus();
  const deleteOrder = useDeleteOrder();
  const increaseDetailQuantity = useIncreaseOrderDetailQuantity();
  const decreaseDetailQuantity = useDecreaseOrderDetailQuantity();
  const deleteOrderDetail = useDeleteOrderDetail();

  useOrderStatusStream();

  const [statusOpen, setStatusOpen] = useState(false);
  const [addDishOpen, setAddDishOpen] = useState(false);
  const [addDishAccountIndex, setAddDishAccountIndex] = useState<number | null>(
    null
  );
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingDetail, setEditingDetail] =
    useState<OrderDetailResponse | null>(null);
  const [deletingDetail, setDeletingDetail] = useState<{
    id?: string;
    dishName?: string;
    dishId?: string;
    quantity?: number;
    accountIndex?: number;
  } | null>(null);

  const order = orderQuery.data;
  const details = detailsQuery.data ?? [];
  const splitDetails =
    splitSnapshot && splitSnapshot.accountCount > 1 && detailsQuery.isSuccess
      ? groupOrderDetailsByAccount(splitSnapshot, details)
      : null;
  const getAccountIndexForDetail = (detail: OrderDetailResponse) => {
    if (!detail.id || !splitDetails) return undefined;
    const assignedAccount = Object.entries(splitDetails.byAccount).find(
      ([, accountDetails]) =>
        accountDetails.some((accountDetail) => accountDetail.id === detail.id)
    );
    return assignedAccount ? Number(assignedAccount[0]) : undefined;
  };

  if (!order) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Button variant="ghost" size="icon" nativeButton={false} render={<Link href="/pedidos" />} aria-label="Volver a pedidos">
          <ArrowLeft />
        </Button>
        {orderQuery.isLoading ? "Cargando pedido..." : "No se encontró el pedido"}
      </div>
    );
  }

  const subtotals = details.reduce(
    (acc, line) => acc + (line.subtotal ?? 0),
    0
  );
  const open = isOpenOrder(order.orderStatusName);
  const canEditDetails =
    canOperate && open &&
    (user?.role === "CAJA" ||
      user?.role === "WAITER" ||
      user?.role === "ADMIN");
  const hasSplitAccounts = !!splitSnapshot && splitSnapshot.accountCount > 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" nativeButton={false} render={<Link href="/pedidos" />} aria-label="Volver a pedidos">
            <ArrowLeft />
          </Button>
          <div>
            <h1 className="font-title text-2xl text-foreground">
              Pedido de Mesa {order.tableNumber ?? "—"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatDateTime(order.dateTime)}
            </p>
          </div>
        </div>
        <OrderStatusBadge name={order.orderStatusName} colorHex={order.colorHex} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => setStatusOpen(true)}
          disabled={!canOperate || !orderStatusActions(order.orderStatusName) || updateStatus.isPending}
          data-icon="inline-start"
        >
          <Pencil />
          Cambiar estado
        </Button>
        {!hasSplitAccounts && (
          <Button
            variant="outline"
            onClick={() => {
              setAddDishAccountIndex(null);
              setAddDishOpen(true);
            }}
            disabled={!canOperate || !open}
            data-icon="inline-start"
          >
            <PlusCircle />
            Agregar plato
          </Button>
        )}
        {isAdmin && (
          <Button
            variant="outline"
            onClick={() => setDeleteOpen(true)}
            disabled={!canOperate}
            data-icon="inline-start"
          >
            <Trash2 />
            Eliminar
          </Button>
        )}
      </div>

      {hasSplitAccounts && splitSnapshot && (
        <Card>
          <CardHeader>
            <CardTitle className="font-title text-lg text-foreground">
              Cuentas divididas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {detailsQuery.isLoading && (
              <p className="text-sm text-muted-foreground">
                Cargando distribución de las cuentas...
              </p>
            )}
            {detailsQuery.isError && (
              <p role="alert" className="text-sm text-destructive">
                No se pudo cargar la distribución de las cuentas.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from(
                { length: splitSnapshot.accountCount },
                (_, accountIndex) => {
                  const accountDetails =
                    splitDetails?.byAccount[accountIndex] ?? [];
                  const subtotal = accountDetails.reduce(
                    (sum, line) => sum + (line.subtotal ?? 0),
                    0
                  );
                  const seatNumber = splitSnapshot.seatNumbers[accountIndex];

                  return (
                    <section
                      key={accountIndex}
                      className="space-y-2 rounded-lg border p-3"
                    >
                      <h2 className="font-medium">
                        Cuenta {accountIndex + 1}
                        {seatNumber !== null && seatNumber !== undefined
                          ? ` · Silla ${seatNumber}`
                          : ""}
                      </h2>
                      {detailsQuery.isLoading ? (
                        <p className="text-sm text-muted-foreground">
                          Cargando líneas...
                        </p>
                      ) : detailsQuery.isError ? (
                        <p className="text-sm text-muted-foreground">
                          No se pudieron cargar las líneas.
                        </p>
                      ) : accountDetails.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          Sin líneas asignadas.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {accountDetails.map((line, index) => (
                            <li
                              key={line.id ?? `${line.dishId}-${index}`}
                              className="flex justify-between gap-2 text-sm"
                            >
                              <span>
                                {line.quantity} × {line.dishName ?? "Plato"}
                              </span>
                              <span className="tabular-nums">
                                {formatAmount(line.subtotal)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {detailsQuery.isSuccess && (
                        <div className="flex justify-between border-t pt-2 text-sm font-semibold">
                          <span>Subtotal</span>
                          <span className="tabular-nums">
                            {formatAmount(subtotal)}
                          </span>
                        </div>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          setAddDishAccountIndex(accountIndex);
                          setAddDishOpen(true);
                        }}
                        disabled={!canOperate || !open}
                        data-icon="inline-start"
                      >
                        <PlusCircle />
                        Agregar plato a esta cuenta
                      </Button>
                    </section>
                  );
                }
              )}
            </div>
            {!!splitDetails?.unassigned.length && (
              <p className="text-sm text-muted-foreground">
                Algunas líneas no coinciden con la distribución guardada y no
                se pudieron asignar a una cuenta.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-title text-lg text-foreground">
              Detalles del pedido
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Mesa</span>
              <span className="font-medium">
                {order.tableNumber ? `Mesa ${order.tableNumber}` : "—"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Mozo</span>
              <span className="font-medium">{order.waiterName ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Fecha</span>
              <span className="font-medium">{formatDateTime(order.dateTime)}</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="shrink-0 text-muted-foreground">Notas</span>
              <span className="max-w-[70%] whitespace-pre-wrap break-words text-right font-medium">
                {order.notes || "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t pt-3">
              <span className="text-muted-foreground">Pagos</span>
              <span className="text-sm text-muted-foreground">
                (se gestiona desde el módulo de pagos)
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-title text-lg text-foreground">
              Líneas del pedido
            </CardTitle>
          </CardHeader>
          <CardContent>
            {detailsQuery.isError ? (
              <p role="alert" className="text-sm text-destructive">
                No se pudieron cargar las líneas del pedido.
              </p>
            ) : details.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {detailsQuery.isLoading
                  ? "Cargando líneas..."
                  : "No hay líneas en este pedido"}
              </p>
            ) : (
              <Table exportData={{
                filename: `pedido-${id}`,
                headers: ["Plato", "Cantidad", "Precio unitario (BOB)", "Subtotal (BOB)"],
                rows: details.map((line) => [line.dishName, line.quantity, line.unitPrice, line.subtotal]),
              }}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plato</TableHead>
                    <TableHead className="text-right">Cant.</TableHead>
                    <TableHead className="text-right">P/U</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {details.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell className="font-medium">{line.dishName ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Disminuir cantidad de ${line.dishName ?? "plato"}`}
                            disabled={
                              !canEditDetails ||
                              !line.id ||
                              (line.quantity ?? 0) <= 1 ||
                              decreaseDetailQuantity.isPending
                            }
                            onClick={() =>
                              line.id && decreaseDetailQuantity.mutate(line.id)
                            }
                          >
                            <Minus />
                          </Button>
                          <span className="min-w-6 text-center">
                            {line.quantity ?? 0}
                          </span>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Aumentar cantidad de ${line.dishName ?? "plato"}`}
                            disabled={
                              !canEditDetails ||
                              !line.id ||
                              increaseDetailQuantity.isPending
                            }
                            onClick={() =>
                              line.id && increaseDetailQuantity.mutate(line.id)
                            }
                          >
                            <Plus />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAmount(line.unitPrice)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAmount(line.subtotal)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Cambiar plato ${line.dishName ?? ""}`}
                            title="Cambiar plato"
                            disabled={!canEditDetails || !line.id}
                            onClick={() => setEditingDetail(line)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Eliminar ${line.dishName ?? "línea"}`}
                            title="Eliminar línea"
                            disabled={
                              !canEditDetails ||
                              !line.id ||
                              deleteOrderDetail.isPending
                            }
                            onClick={() =>
                              setDeletingDetail({
                                id: line.id,
                                dishName: line.dishName,
                                dishId: line.dishId,
                                quantity: line.quantity,
                                accountIndex: getAccountIndexForDetail(line),
                              })
                            }
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={4} className="font-title text-base text-foreground">
                      Total
                    </TableCell>
                    <TableCell className="text-right text-base font-semibold tabular-nums text-foreground">
                      {formatAmount(subtotals)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <ChangeOrderStatusDialog
        open={canOperate && statusOpen}
        onOpenChange={setStatusOpen}
        orderId={id}
        currentStatusName={order.orderStatusName}
      />

      <AddDishDialog
        open={canOperate && addDishOpen}
        onOpenChange={(nextOpen) => {
          setAddDishOpen(nextOpen);
          if (!nextOpen) setAddDishAccountIndex(null);
        }}
        orderId={id}
        accountLabel={
          addDishAccountIndex === null
            ? undefined
            : `Cuenta ${addDishAccountIndex + 1}`
        }
        onAdded={(detail, request) => {
          if (addDishAccountIndex === null) return;
          assignOrderDetailToAccount(
            id,
            detail.id,
            detail.dishId ?? request.dishId,
            detail.quantity ?? request.quantity,
            addDishAccountIndex
          );
        }}
      />

      {canOperate && editingDetail && (
        <EditOrderDetailDialog
          open
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setEditingDetail(null);
          }}
          detail={editingDetail}
        />
      )}

      <ConfirmDialog
        open={canOperate && !!deletingDetail}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !deleteOrderDetail.isPending) {
            setDeletingDetail(null);
          }
        }}
        title="Eliminar línea del pedido"
        description={`¿Eliminar ${deletingDetail?.dishName ?? "esta línea"} del pedido?`}
        confirmLabel="Eliminar línea"
        destructive
        pending={deleteOrderDetail.isPending}
        onConfirm={() => {
          if (!deletingDetail?.id) return;
          deleteOrderDetail.mutate(deletingDetail.id, {
            onSuccess: () => {
              removeOrderDetailFromAccount(
                id,
                deletingDetail.id,
                deletingDetail.dishId,
                deletingDetail.quantity,
                deletingDetail.accountIndex
              );
              setDeletingDetail(null);
            },
          });
        }}
      />

      <ConfirmDialog
        open={canOperate && deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Eliminar pedido"
        description="El pedido se eliminará de forma lógica. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        pending={deleteOrder.isPending}
        onConfirm={() =>
          deleteOrder.mutate(id, {
            onSuccess: () => {
              removeOrderSplit(id);
              router.push("/pedidos");
            },
          })
        }
      />
    </div>
  );
}