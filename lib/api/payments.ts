import { apiFetch } from "@/lib/api/http";
import type { components } from "@/types/api";

type ApiPaymentCreateRequest = components["schemas"]["PaymentCreateRequest"];
type PaymentConfirmRequest = components["schemas"]["PaymentConfirmRequest"];
type ApiSplitPaymentRequest = components["schemas"]["SplitPaymentRequest"];
type PaymentResponse = components["schemas"]["PaymentResponse"];
type PaymentReceiptResponse = components["schemas"]["PaymentReceiptResponse"];
type PagePaymentResponse = components["schemas"]["PagePaymentResponse"];
type PaymentStatusRequest = components["schemas"]["PaymentStatusRequest"];
type PaymentStatusResponse = components["schemas"]["PaymentStatusResponse"];
type PaymentStatusName = NonNullable<PaymentStatusRequest["name"]>;

export type PaymentMethod = Extract<
  ApiPaymentCreateRequest["paymentMethod"],
  "CASH" | "QR"
>;
export type PaymentCreateBody = Omit<
  ApiPaymentCreateRequest,
  "paymentMethod"
> & { paymentMethod: PaymentMethod };
export type SplitPaymentBody = Omit<ApiSplitPaymentRequest, "parts"> & {
  parts: Array<
    Omit<ApiSplitPaymentRequest["parts"][number], "paymentMethod"> & {
      paymentMethod: PaymentMethod;
    }
  >;
};

export interface PaymentsListParams {
  status?: PaymentStatusName;
  page?: number;
  size?: number;
  sort?: string[];
}

function paymentsQuery(params: PaymentsListParams = {}): string {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  search.set("page", String(params.page ?? 0));
  search.set("size", String(params.size ?? 10));
  for (const sort of params.sort ?? []) search.append("sort", sort);
  return `?${search.toString()}`;
}

export const paymentsApi = {
  list(params: PaymentsListParams = {}) {
    return apiFetch<PagePaymentResponse>(`/payments${paymentsQuery(params)}`);
  },
  get(id: string) {
    return apiFetch<PaymentResponse>(`/payments/${id}`);
  },
  byOrder(orderId: string) {
    return apiFetch<PaymentResponse[]>(`/payments/order/${orderId}`);
  },
  create(body: PaymentCreateBody) {
    return apiFetch<PaymentResponse>("/payments", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  split(orderId: string, body: SplitPaymentBody) {
    return apiFetch<PaymentResponse[]>(`/payments/split/${orderId}`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  confirm(id: string, body: PaymentConfirmRequest) {
    return apiFetch<PaymentResponse>(`/payments/${id}/confirm`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },
  fail(id: string) {
    return apiFetch<PaymentResponse>(`/payments/${id}/fail`, {
      method: "PATCH",
    });
  },
  receipt(id: string) {
    return apiFetch<PaymentReceiptResponse>(`/payments/${id}/receipt`);
  },
  remove(id: string) {
    return apiFetch<void>(`/payments/${id}`, { method: "DELETE" });
  },
};

export const paymentStatusesApi = {
  list() {
    return apiFetch<PaymentStatusResponse[]>("/payment-statuses");
  },
  get(id: string) {
    return apiFetch<PaymentStatusResponse>(`/payment-statuses/${id}`);
  },
  create(body: PaymentStatusRequest) {
    return apiFetch<PaymentStatusResponse>("/payment-statuses", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  update(id: string, body: PaymentStatusRequest) {
    return apiFetch<PaymentStatusResponse>(`/payment-statuses/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  remove(id: string) {
    return apiFetch<void>(`/payment-statuses/${id}`, { method: "DELETE" });
  },
};
