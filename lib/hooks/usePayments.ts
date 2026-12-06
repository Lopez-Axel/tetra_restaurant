"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  paymentStatusesApi,
  paymentsApi,
  type PaymentCreateBody,
  type PaymentsListParams,
  type SplitPaymentBody,
} from "@/lib/api/payments";
import { useSplitAccountsStore } from "@/lib/stores/split-accounts";
import type { components } from "@/types/api";

type PaymentConfirmRequest = components["schemas"]["PaymentConfirmRequest"];
type PaymentStatusRequest = components["schemas"]["PaymentStatusRequest"];

export const paymentQueryKeys = {
  lists: ["payments", "list"] as const,
  list: (params: PaymentsListParams) => ["payments", "list", params] as const,
  detail: (id: string) => ["payments", "detail", id] as const,
  order: (orderId: string) => ["payments", "order", orderId] as const,
  receipt: (id: string) => ["payments", "receipt", id] as const,
  statuses: ["payment-statuses"] as const,
  status: (id: string) => ["payment-statuses", id] as const,
};

export function usePayments(params: PaymentsListParams) {
  return useQuery({
    queryKey: paymentQueryKeys.list(params),
    queryFn: () => paymentsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function usePayment(id: string) {
  return useQuery({
    queryKey: paymentQueryKeys.detail(id),
    queryFn: () => paymentsApi.get(id),
    enabled: !!id,
  });
}

export function useOrderPayments(orderId: string) {
  return useQuery({
    queryKey: paymentQueryKeys.order(orderId),
    queryFn: () => paymentsApi.byOrder(orderId),
    enabled: !!orderId,
  });
}

export function usePaymentReceipt(id: string, enabled = true) {
  return useQuery({
    queryKey: paymentQueryKeys.receipt(id),
    queryFn: () => paymentsApi.receipt(id),
    enabled: enabled && !!id,
  });
}

function useInvalidatePayments() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["payments"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  };
}

export function useCreatePayment() {
  const invalidate = useInvalidatePayments();
  return useMutation({
    mutationFn: (body: PaymentCreateBody) => paymentsApi.create(body),
    onSuccess: () => {
      invalidate();
      toast.success("Cobro creado");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Error al crear el cobro");
    },
  });
}

export function useSplitPayment() {
  const invalidate = useInvalidatePayments();
  return useMutation({
    mutationFn: ({
      orderId,
      body,
    }: {
      orderId: string;
      body: SplitPaymentBody;
    }) => paymentsApi.split(orderId, body),
    onSuccess: () => {
      invalidate();
      toast.success("Cuenta dividida en cobros");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al dividir la cuenta"
      );
    },
  });
}

export function useConfirmPayment() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePayments();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: PaymentConfirmRequest;
    }) => paymentsApi.confirm(id, body),
    onSuccess: async (payment, variables) => {
      invalidate();
      queryClient.invalidateQueries({
        queryKey: paymentQueryKeys.detail(variables.id),
      });
      const orderId = payment.orderId;
      if (orderId && useSplitAccountsStore.getState().orderSplitsById[orderId]) {
        try {
          const orderPayments = await paymentsApi.byOrder(orderId);
          if (
            orderPayments.length > 0 &&
            orderPayments.every((item) => item.status === "CONFIRMED")
          ) {
            useSplitAccountsStore.getState().removeOrderSplit(orderId);
          }
        } catch (error) {
          toast.error(
            error instanceof Error
              ? `Pago confirmado, pero no se pudo verificar el resto de pagos: ${error.message}`
              : "Pago confirmado, pero no se pudo verificar el resto de pagos"
          );
        }
      }
      toast.success("Pago confirmado");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al confirmar el pago"
      );
    },
  });
}

export function useFailPayment() {
  const invalidate = useInvalidatePayments();
  return useMutation({
    mutationFn: (id: string) => paymentsApi.fail(id),
    onSuccess: () => {
      invalidate();
      toast.success("Intento de pago marcado como fallido");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al marcar el pago como fallido"
      );
    },
  });
}

export function useDeletePayment() {
  const invalidate = useInvalidatePayments();
  return useMutation({
    mutationFn: (id: string) => paymentsApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast.success("Pago eliminado");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Error al eliminar el pago");
    },
  });
}

export function usePaymentStatuses() {
  return useQuery({
    queryKey: paymentQueryKeys.statuses,
    queryFn: () => paymentStatusesApi.list(),
  });
}

export function useCreatePaymentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PaymentStatusRequest) =>
      paymentStatusesApi.create(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentQueryKeys.statuses });
      toast.success("Estado de pago creado");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Error al crear el estado");
    },
  });
}

export function useUpdatePaymentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PaymentStatusRequest }) =>
      paymentStatusesApi.update(id, body),
    onSuccess: (_status, variables) => {
      queryClient.invalidateQueries({ queryKey: paymentQueryKeys.statuses });
      queryClient.invalidateQueries({
        queryKey: paymentQueryKeys.status(variables.id),
      });
      toast.success("Estado de pago actualizado");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al actualizar el estado"
      );
    },
  });
}

export function useDeletePaymentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => paymentStatusesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentQueryKeys.statuses });
      toast.success("Estado de pago eliminado");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Error al eliminar el estado"
      );
    },
  });
}
