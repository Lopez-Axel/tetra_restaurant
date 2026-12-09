"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ordersApi, type OrderCreateBody, type OrdersListParams } from "@/lib/api/orders";
import type { components } from "@/types/api";

type OrderDetailCreateRequest = components["schemas"]["OrderDetailCreateRequest"];
type OrderDetailUpdateRequest = components["schemas"]["OrderDetailUpdateRequest"];
type OrderStatusName = NonNullable<
  components["schemas"]["OrderStatusUpdateRequest"]["statusName"]
>;

export const orderQueryKeys = {
  lists: ["orders", "list"] as const,
  list: (params: OrdersListParams) => ["orders", "list", params] as const,
  my: (params: OrdersListParams) => ["orders", "my", params] as const,
  detail: (id: string) => ["orders", "detail", id] as const,
  details: (id: string) => ["orders", "detail", id, "lines"] as const,
};

export function useOrders(params: OrdersListParams, enabled = true) {
  return useQuery({
    queryKey: orderQueryKeys.list(params),
    queryFn: () => ordersApi.list(params),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useCarouselOrders(enabled = true) {
  return useQuery({
    queryKey: [...orderQueryKeys.lists, "carousel"],
    queryFn: async ({ signal }) => {
      const params = { size: 100, sort: ["dateTime,asc", "id,asc"] };
      const first = await ordersApi.list(params, signal);
      const orders = [...(first.content ?? [])];
      for (let page = 1; page < (first.totalPages ?? 1); page++) {
        const result = await ordersApi.list({ ...params, page }, signal);
        orders.push(...(result.content ?? []));
      }
      return orders;
    },
    enabled,
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
  });
}

export function useMyOrders(params: Omit<OrdersListParams, "tableId">) {
  return useQuery({
    queryKey: orderQueryKeys.my(params),
    queryFn: () => ordersApi.my(params),
    placeholderData: (previous) => previous,
  });
}

export function useOrder(id: string, refetchInterval?: number) {
  return useQuery({
    queryKey: orderQueryKeys.detail(id),
    queryFn: () => ordersApi.get(id),
    refetchInterval,
    enabled: !!id,
  });
}

export function useOrderDetails(orderId: string) {
  return useQuery({
    queryKey: orderQueryKeys.details(orderId),
    queryFn: () => ordersApi.details(orderId),
    enabled: !!orderId,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: OrderCreateBody) => ordersApi.create(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Pedido creado");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al crear el pedido"
      );
    },
  });
}

export function useAddOrderDetail(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: OrderDetailCreateRequest) =>
      ordersApi.addDetail(orderId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Plato agregado al pedido");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Error al agregar el plato");
    },
  });
}

export function useUpdateOrderDetail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: OrderDetailUpdateRequest }) =>
      ordersApi.updateDetail(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Línea del pedido actualizada");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al actualizar la línea"
      );
    },
  });
}

export function useDeleteOrderDetail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ordersApi.deleteDetail(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Línea del pedido eliminada");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al eliminar la línea"
      );
    },
  });
}

export function useIncreaseOrderDetailQuantity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ordersApi.increaseDetailQuantity(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al aumentar la cantidad"
      );
    },
  });
}

export function useDecreaseOrderDetailQuantity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ordersApi.decreaseDetailQuantity(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al disminuir la cantidad"
      );
    },
  });
}

export function useUpdateOrderStatus({ showSuccess = true } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, statusName }: { id: string; statusName: OrderStatusName }) =>
      ordersApi.updateStatus(id, statusName),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      if (showSuccess) toast.success("Estado del pedido actualizado");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al actualizar el estado"
      );
    },
  });
}

export function useDeleteOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ordersApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Pedido eliminado");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Error al eliminar el pedido");
    },
  });
}