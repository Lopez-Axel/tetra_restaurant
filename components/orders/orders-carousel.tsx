"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
} from "@dnd-kit/core";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, GripVertical } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { useCajaOperational } from "@/lib/hooks/useCaja";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCarouselOrders, useOrderDetails, useUpdateOrderStatus } from "@/lib/hooks/useOrders";
import { useAuthStore } from "@/lib/stores/auth";
import { formatDateTime } from "@/lib/utils/dates";
import { formatAmount } from "@/lib/utils/money";
import { orderStatusActions, orderStatusLabel, resolveOrderStatus } from "@/lib/utils/order-status";
import type { components } from "@/types/api";

type Order = components["schemas"]["OrderResponse"];
type Direction = "up" | "down";
const PAGE_SIZE = 3;

function dragDirection({ x, y }: DragEndEvent["delta"]): Direction | null {
  if (Math.abs(y) < 48 || Math.abs(y) <= Math.abs(x)) return null;
  return y < 0 ? "up" : "down";
}

function orderTitle(order: Order) {
  return order.tableNumber == null ? "Pedido sin mesa" : `Mesa ${order.tableNumber}`;
}

function OrderCard({ order, busy, onChange }: {
  order: Order;
  busy: boolean;
  onChange: (order: Order, direction: Direction) => void;
}) {
  const actions = orderStatusActions(order.orderStatusName);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: order.id ?? "",
    disabled: busy || !actions || !order.id,
  });
  const details = useOrderDetails(order.id ?? "");
  const status = resolveOrderStatus(order.orderStatusName, order.colorHex);

  return (
    <article
      ref={setNodeRef}
      className={`flex h-full min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 ${isDragging ? "opacity-50" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-title text-xl font-semibold">{orderTitle(order)}</h2>
          <p className="text-xs text-muted-foreground">{formatDateTime(order.dateTime)}</p>
        </div>
        <OrderStatusBadge name={order.orderStatusName} colorHex={status.color} />
      </div>

      <div className="flex-1 space-y-3 border-y py-3 text-sm">
        {order.id && details.isPending && <p className="text-muted-foreground">Cargando platos…</p>}
        {details.isError && <p role="alert">No se pudieron cargar los platos.</p>}
        {details.isSuccess && (
          details.data.length ? (
            <ul className="space-y-1">
              {details.data.map((line, index) => (
                <li key={line.id ?? index}>{line.quantity ?? "—"} × {line.dishName ?? "Plato"}</li>
              ))}
            </ul>
          ) : <p className="text-muted-foreground">Sin platos</p>
        )}
        {order.notes && <p className="whitespace-pre-wrap wrap-break-word text-muted-foreground">{order.notes}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{formatAmount(order.total)}</p>
        {order.id && (
          <Link href={`/pedidos/${order.id}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            Ver detalle
          </Link>
        )}
      </div>
      {actions && order.id && (
        <Button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Cambiar estado del pedido de ${orderTitle(order)}`}
          variant="outline"
          className="w-full touch-none cursor-grab active:cursor-grabbing"
          disabled={busy}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            if (!event.repeat) onChange(order, event.key === "ArrowUp" ? "up" : "down");
          }}
        >
          <GripVertical aria-hidden="true" /> Arrastrar para cambiar estado
        </Button>
      )}
    </article>
  );
}

export function OrdersCarousel() {
  const [page, setPage] = useState(0);
  const [drag, setDrag] = useState<{ id: string; direction: Direction | null } | null>(null);
  const [previousOrders, setPreviousOrders] = useState<Order[]>();
  const [cancelled, setCancelled] = useState<Order[]>([]);
  const [changes, setChanges] = useState<Order[]>([]);
  const trackRef = useRef<HTMLUListElement>(null);
  const dragSource = useRef<{ id: string; status?: string } | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }));
  const role = useAuthStore((state) => state.user?.role);
  const query = useCarouselOrders();
  const updateStatus = useUpdateOrderStatus({ showSuccess: false });
  const caja = useCajaOperational();
  const canOperate = caja.data === true && !caja.isError;

  if (query.data && query.data !== previousOrders) {
    setPreviousOrders(query.data);
    if (previousOrders) {
      const previousStatuses = new Map(previousOrders.map((order) => [order.id, order.orderStatusName]));
      const updated = query.data.filter((order) =>
        order.id && previousStatuses.has(order.id) &&
        previousStatuses.get(order.id) !== order.orderStatusName
      );
      const cancellations = query.data.filter((order) =>
        order.id && order.orderStatusName === "CANCELLED" &&
        previousStatuses.get(order.id) !== "CANCELLED"
      );
      if (updated.length) setChanges(updated);
      if (cancellations.length) {
        setCancelled((pending) => {
          const pendingIds = new Set(pending.map((order) => order.id));
          return [...pending, ...cancellations.filter((order) => !pendingIds.has(order.id))];
        });
      }
    }
  }

  const visibleOrders = (query.data ?? []).filter(({ orderStatusName }) =>
    orderStatusName === "PENDING" ||
    orderStatusName === "IN_PROGRESS" ||
    (orderStatusName === "SERVED" && role !== "CHEF")
  );
  const totalOrders = visibleOrders.length;
  const totalPages = Math.ceil(totalOrders / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(0, totalPages - 1));
  if (page !== currentPage) setPage(currentPage);
  const orders = visibleOrders.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const dragged = drag && orders.find((order) => order.id === drag.id);
  const dragActions = orderStatusActions(dragged?.orderStatusName);

  function movePage(next: number) {
    setPage(next);
    trackRef.current?.scrollTo({ left: 0 });
  }

  function handleDragMove({ active, delta }: DragMoveEvent) {
    const direction = dragDirection(delta);
    setDrag((previous) => previous?.direction === direction ? previous : { id: String(active.id), direction });
  }

  function changeStatus(order: Order, direction: Direction) {
    const actions = orderStatusActions(order.orderStatusName);
    if (!canOperate || !order.id || !actions || updateStatus.isPending) return;
    updateStatus.mutate({
      id: order.id,
      statusName: direction === "up" ? actions.advance : "CANCELLED",
    });
  }

  function handleDragEnd({ active, delta }: DragEndEvent) {
    const source = dragSource.current;
    dragSource.current = null;
    setDrag(null);
    const direction = dragDirection(delta);
    const order = visibleOrders.find(({ id }) => id === active.id);
    if (direction && order && source?.id === order.id && source?.status === order.orderStatusName) {
      changeStatus(order, direction);
    }
  }

  return (
    <section className="@container min-w-0 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-title text-3xl font-bold">Carrusel de pedidos</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" nativeButton={false} render={<Link href="/pedidos" />}>
            Ver lista
          </Button>
          <Button nativeButton={false} render={<Link href="/pedidos/nuevo" />}>
            Nuevo pedido
          </Button>
        </div>
      </header>

      <p className="text-sm text-muted-foreground">
        Los pedidos más antiguos aparecen primero. Arrastra el botón de estado hacia arriba para poner en proceso o servir, y hacia abajo para cancelar.
      </p>

      <DndContext
        sensors={sensors}
        accessibility={{
          screenReaderInstructions: {
            draggable: "Pulsa flecha arriba para avanzar el estado o flecha abajo para cancelar el pedido.",
          },
          announcements: {
            onDragStart: () => "Arrastre iniciado.",
            onDragOver: () => undefined,
            onDragEnd: () => "Arrastre finalizado.",
            onDragCancel: () => "Arrastre cancelado.",
          },
        }}
        autoScroll={false}
        onDragStart={({ active }) => {
          const order = orders.find(({ id }) => id === active.id);
          dragSource.current = order?.id ? { id: order.id, status: order.orderStatusName } : null;
          setDrag({ id: String(active.id), direction: null });
        }}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          dragSource.current = null;
          setDrag(null);
        }}
      >
        <ul ref={trackRef} aria-label="Pedidos por orden de llegada" className="grid snap-x snap-mandatory auto-cols-[90%] grid-flow-col gap-3 overflow-x-auto pb-2 @sm:auto-cols-[65%] @3xl:grid-cols-3">
          {orders.map((order, index) => (
            <li key={order.id ?? index} className="min-w-0 snap-start">
              <OrderCard
                order={order}
                busy={!canOperate || updateStatus.isPending}
                onChange={changeStatus}
              />
            </li>
          ))}
        </ul>
        <DragOverlay dropAnimation={null}>
          {drag && dragged && dragActions && (
            <div aria-hidden="true" className="flex items-center justify-center gap-2 rounded-lg border border-primary bg-popover px-3 py-2 text-sm font-medium shadow-lg">
              {drag.direction === "up" && <ArrowUp className="size-4" />}
              {drag.direction === "down" && <ArrowDown className="size-4" />}
              {drag.direction === "up" ? dragActions.advanceLabel : drag.direction === "down" ? "Cancelar pedido" : orderTitle(dragged)}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {query.isPending && <p role="status">Cargando pedidos…</p>}
      {query.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert">No se pudieron cargar los pedidos.</p>
          <Button variant="outline" onClick={() => query.refetch()}>Reintentar</Button>
        </div>
      )}
      {query.isSuccess && !totalOrders && (
        <p className="rounded-xl border border-dashed p-6 text-muted-foreground">
          No hay pedidos para mostrar.
        </p>
      )}

      {totalPages > 1 && (
        <nav aria-label="Páginas de pedidos" className="flex items-center justify-between gap-3 border-t pt-3">
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {orders.length > 0 ? `${currentPage * PAGE_SIZE + 1}–${currentPage * PAGE_SIZE + orders.length} de ${totalOrders}` : `Página ${currentPage + 1}`}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" aria-label="Pedidos anteriores" disabled={currentPage === 0} onClick={() => movePage(currentPage - 1)}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="icon" aria-label="Pedidos siguientes" disabled={currentPage + 1 >= totalPages} onClick={() => movePage(currentPage + 1)}>
              <ChevronRight />
            </Button>
          </div>
        </nav>
      )}

      <div role="status" className="text-sm text-muted-foreground">
        {changes.filter((order) => order.orderStatusName !== "CANCELLED").map((order) => (
          <p key={order.id}>{orderTitle(order)} · {orderStatusLabel(order.orderStatusName)}</p>
        ))}
      </div>

      <Dialog open={cancelled.length > 0} onOpenChange={(open) => !open && setCancelled([])}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{cancelled.length === 1 ? "Pedido cancelado" : "Pedidos cancelados"}</DialogTitle>
            <DialogDescription>
              {cancelled.length === 1 ? "Se retiró este pedido del carrusel." : "Se retiraron estos pedidos del carrusel."}
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
            {cancelled.map((order) => (
              <li key={order.id}>{orderTitle(order)} · {formatDateTime(order.dateTime)}</li>
            ))}
          </ul>
          <DialogFooter>
            <Button onClick={() => setCancelled([])}>Entendido</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
