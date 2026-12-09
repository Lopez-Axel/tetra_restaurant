import { apiFetch } from "@/lib/api/http";
import type { components } from "@/types/api";

type OrderCreateRequest = components["schemas"]["OrderCreateRequest"];
// El backend admite pedidos sin mesa aunque el OpenAPI generado exija un UUID.
export type OrderCreateBody = Omit<OrderCreateRequest, "tableId"> & {
  tableId: OrderCreateRequest["tableId"] | null;
};

type OrderDetailCreateRequest = components["schemas"]["OrderDetailCreateRequest"];
type OrderDetailUpdateRequest = components["schemas"]["OrderDetailUpdateRequest"];
type OrderDetailResponse = components["schemas"]["OrderDetailResponse"];
type OrderResponse = components["schemas"]["OrderResponse"];
type PageOrderResponse = components["schemas"]["PageOrderResponse"];
type OrderStatusName = NonNullable<
  components["schemas"]["OrderStatusUpdateRequest"]["statusName"]
>;

export interface OrdersListParams {
  tableId?: string;
  page?: number;
  size?: number;
  sort?: string[];
}

function ordersQuery(params: OrdersListParams = {}): string {
  const search = new URLSearchParams();
  if (params.tableId) search.set("tableId", params.tableId);
  search.set("page", String(params.page ?? 0));
  search.set("size", String(params.size ?? 10));
  for (const sort of params.sort ?? []) search.append("sort", sort);
  const query = search.toString();
  return query ? `?${query}` : "";
}

export const ordersApi = {
  list(params: OrdersListParams = {}, signal?: AbortSignal) {
    return apiFetch<PageOrderResponse>(`/orders${ordersQuery(params)}`, { signal });
  },
  my(params: Omit<OrdersListParams, "tableId"> = {}) {
    return apiFetch<PageOrderResponse>(`/orders/my${ordersQuery(params)}`);
  },
  get(id: string) {
    return apiFetch<OrderResponse>(`/orders/${id}`);
  },
  details(orderId: string) {
    return apiFetch<OrderDetailResponse[]>(`/orders/${orderId}/details`);
  },
  create(body: OrderCreateBody) {
    return apiFetch<OrderResponse>("/orders", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  addDetail(orderId: string, body: OrderDetailCreateRequest) {
    return apiFetch<OrderDetailResponse>(`/orders/${orderId}/details`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  updateDetail(id: string, body: OrderDetailUpdateRequest) {
    return apiFetch<OrderDetailResponse>(`/order-details/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  deleteDetail(id: string) {
    return apiFetch<void>(`/order-details/${id}`, { method: "DELETE" });
  },
  increaseDetailQuantity(id: string) {
    return apiFetch<OrderDetailResponse>(`/order-details/${id}/increase`, {
      method: "PATCH",
    });
  },
  decreaseDetailQuantity(id: string) {
    return apiFetch<OrderDetailResponse>(`/order-details/${id}/decrease`, {
      method: "PATCH",
    });
  },
  updateStatus(id: string, statusName: OrderStatusName) {
    return apiFetch<OrderResponse>(`/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ statusName }),
    });
  },
  remove(id: string) {
    return apiFetch<void>(`/orders/${id}`, { method: "DELETE" });
  },
};