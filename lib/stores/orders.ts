"use client";

import { create } from "zustand";
import type { OrdersListParams } from "@/lib/api/orders";
import type { components } from "@/types/api";

type OrderStatusName = NonNullable<
  components["schemas"]["OrderStatusUpdateRequest"]["statusName"]
>;

interface OrdersUiState {
  tableId: string | null;
  status: OrderStatusName | null;
  pageIndex: number;
  pageSize: number;
  sort: string[];
  setTableId: (tableId: string | null) => void;
  setStatus: (status: OrderStatusName | null) => void;
  setPageIndex: (pageIndex: number) => void;
  setPageSize: (pageSize: number) => void;
  setSort: (sort: string[]) => void;
  getListParams: () => OrdersListParams;
  canChangeStatus: (statusName: string | undefined) => boolean;
  reset: () => void;
}

const initialState = {
  tableId: null,
  status: null,
  pageIndex: 0,
  pageSize: 10,
  sort: ["dateTime,desc"],
};

export const useOrdersUiStore = create<OrdersUiState>()((set, get) => ({
  ...initialState,
  setTableId: (tableId) => set({ tableId, pageIndex: 0 }),
  setStatus: (status) => set({ status, pageIndex: 0 }),
  setPageIndex: (pageIndex) => set({ pageIndex }),
  setPageSize: (pageSize) => set({ pageSize, pageIndex: 0 }),
  setSort: (sort) => set({ sort, pageIndex: 0 }),
  getListParams: () => {
    const { tableId, pageIndex, pageSize, sort } = get();
    return { tableId: tableId ?? undefined, page: pageIndex, size: pageSize, sort };
  },
  canChangeStatus: (statusName) => statusName !== "SERVED",
  reset: () => set(initialState),
}));
