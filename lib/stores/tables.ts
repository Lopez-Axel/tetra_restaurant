"use client";

import { create } from "zustand";

interface TablesUiState {
  search: string;
  statusId: string | null;
  selectedTableId: string | null;
  activeTableId: string | null;
  isCreateDialogOpen: boolean;
  setSearch: (search: string) => void;
  setStatusId: (statusId: string | null) => void;
  setSelectedTableId: (selectedTableId: string | null) => void;
  setActiveTableId: (activeTableId: string | null) => void;
  setCreateDialogOpen: (isOpen: boolean) => void;
  resetFilters: () => void;
}

export const useTablesUiStore = create<TablesUiState>()((set) => ({
  search: "",
  statusId: null,
  selectedTableId: null,
  activeTableId: null,
  isCreateDialogOpen: false,
  setSearch: (search) => set({ search }),
  setStatusId: (statusId) => set({ statusId }),
  setSelectedTableId: (selectedTableId) => set({ selectedTableId }),
  setActiveTableId: (activeTableId) => set({ activeTableId }),
  setCreateDialogOpen: (isCreateDialogOpen) => set({ isCreateDialogOpen }),
  resetFilters: () => set({ search: "", statusId: null }),
}));
