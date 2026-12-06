"use client";

import { create } from "zustand";

interface RestaurantSeatUiState {
  openTableIds: string[];
  selectedSeatIdsByTable: Record<string, string[]>;
  toggleSeatPanel: (tableId: string) => void;
  closeSeatPanel: (tableId: string) => void;
  setSelectedSeatIds: (tableId: string, seatIds: string[]) => void;
}

export const useRestaurantSeatStore = create<RestaurantSeatUiState>()((set) => ({
  openTableIds: [],
  selectedSeatIdsByTable: {},
  toggleSeatPanel: (tableId) =>
    set((state) => ({
      openTableIds: state.openTableIds.includes(tableId)
        ? state.openTableIds.filter((id) => id !== tableId)
        : [...state.openTableIds, tableId],
    })),
  closeSeatPanel: (tableId) =>
    set((state) => ({
      openTableIds: state.openTableIds.filter((id) => id !== tableId),
    })),
  setSelectedSeatIds: (tableId, seatIds) =>
    set((state) => ({
      selectedSeatIdsByTable: {
        ...state.selectedSeatIdsByTable,
        [tableId]: seatIds,
      },
    })),
}));
