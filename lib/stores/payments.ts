"use client";

import { create } from "zustand";
import type { PaymentsListParams } from "@/lib/api/payments";

type PaymentStatus = NonNullable<PaymentsListParams["status"]>;

interface PaymentsUiState {
  status: PaymentStatus | null;
  search: string;
  pageIndex: number;
  pageSize: number;
  setStatus: (status: PaymentStatus | null) => void;
  setSearch: (search: string) => void;
  setPageIndex: (pageIndex: number) => void;
  setPageSize: (pageSize: number) => void;
}

export const usePaymentsUiStore = create<PaymentsUiState>()((set) => ({
  status: null,
  search: "",
  pageIndex: 0,
  pageSize: 10,
  setStatus: (status) => set({ status, pageIndex: 0 }),
  setSearch: (search) => set({ search, pageIndex: 0 }),
  setPageIndex: (pageIndex) => set({ pageIndex }),
  setPageSize: (pageSize) => set({ pageSize, pageIndex: 0 }),
}));
