"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { components } from "@/types/api";

export type SplitAccountLines = Record<number, Record<string, number>>;

export interface SplitDetailAssignment {
  detailId?: string;
  dishId: string;
  quantity: number;
  accountIndex: number;
}

export interface SplitAccountSnapshot {
  accountCount: number;
  linesByAccount: SplitAccountLines;
  seatNumbers: Array<number | null>;
  detailAccountById?: Record<string, number>;
  detailAssignments?: SplitDetailAssignment[];
}

export interface GroupedOrderDetails {
  byAccount: Record<number, components["schemas"]["OrderDetailResponse"][]>;
  unassigned: components["schemas"]["OrderDetailResponse"][];
}

interface SplitAccountsState {
  accountCount: number;
  linesByAccount: SplitAccountLines;
  orderSplitsById: Record<string, SplitAccountSnapshot>;
  setAccountCount: (count: number, maxCount: number) => void;
  addDish: (accountIndex: number, dishId: string, quantity: number) => void;
  updateQuantity: (
    accountIndex: number,
    dishId: string,
    delta: number
  ) => void;
  saveOrderSplit: (orderId: string, seatNumbers: Array<number | null>) => void;
  assignOrderDetailToAccount: (
    orderId: string,
    detailId: string | undefined,
    dishId: string,
    quantity: number,
    accountIndex: number
  ) => void;
  removeOrderDetailFromAccount: (
    orderId: string,
    detailId: string | undefined,
    dishId: string | undefined,
    quantity: number | undefined,
    accountIndex: number | undefined
  ) => void;
  removeOrderSplit: (orderId: string) => void;
  reset: () => void;
}

const initialState = {
  accountCount: 1,
  linesByAccount: { 0: {} },
};

export const useSplitAccountsStore = create<SplitAccountsState>()(
  persist(
    (set) => ({
      ...initialState,
      orderSplitsById: {},
      setAccountCount: (requestedCount, maxCount) =>
        set((state) => {
          const accountCount = Math.max(
            1,
            Math.min(maxCount, Math.floor(requestedCount) || 1)
          );
          const linesByAccount: SplitAccountLines = {};

          for (let index = 0; index < accountCount; index += 1) {
            linesByAccount[index] = { ...(state.linesByAccount[index] ?? {}) };
          }

          for (const [index, lines] of Object.entries(state.linesByAccount)) {
            if (Number(index) < accountCount) continue;
            const destination = linesByAccount[accountCount - 1];
            for (const [dishId, quantity] of Object.entries(lines)) {
              destination[dishId] = (destination[dishId] ?? 0) + quantity;
            }
          }

          return { accountCount, linesByAccount };
        }),
      addDish: (accountIndex, dishId, quantity) =>
        set((state) => ({
          linesByAccount: {
            ...state.linesByAccount,
            [accountIndex]: {
              ...(state.linesByAccount[accountIndex] ?? {}),
              [dishId]:
                (state.linesByAccount[accountIndex]?.[dishId] ?? 0) + quantity,
            },
          },
        })),
      updateQuantity: (accountIndex, dishId, delta) =>
        set((state) => {
          const account = { ...(state.linesByAccount[accountIndex] ?? {}) };
          const quantity = (account[dishId] ?? 0) + delta;
          if (quantity <= 0) {
            delete account[dishId];
          } else {
            account[dishId] = quantity;
          }

          return {
            linesByAccount: {
              ...state.linesByAccount,
              [accountIndex]: account,
            },
          };
        }),
      saveOrderSplit: (orderId, seatNumbers) =>
        set((state) => ({
          orderSplitsById: {
            ...state.orderSplitsById,
            [orderId]: {
              accountCount: state.accountCount,
              linesByAccount: Object.fromEntries(
                Object.entries(state.linesByAccount).map(([index, lines]) => [
                  index,
                  { ...lines },
                ])
              ),
              seatNumbers: [...seatNumbers],
              detailAccountById: {},
            },
          },
        })),
      assignOrderDetailToAccount: (
        orderId,
        detailId,
        dishId,
        quantity,
        accountIndex
      ) =>
        set((state) => {
          const snapshot = state.orderSplitsById[orderId];
          if (
            !snapshot ||
            !Number.isInteger(accountIndex) ||
            accountIndex < 0 ||
            accountIndex >= snapshot.accountCount
          ) {
            return {};
          }

          return {
            orderSplitsById: {
              ...state.orderSplitsById,
              [orderId]: {
                ...snapshot,
                detailAssignments: [
                  ...(snapshot.detailAssignments ?? []),
                  { detailId, dishId, quantity, accountIndex },
                ],
              },
            },
          };
        }),
      removeOrderDetailFromAccount: (
        orderId,
        detailId,
        dishId,
        quantity,
        accountIndex
      ) =>
        set((state) => {
          const snapshot = state.orderSplitsById[orderId];
          if (!snapshot) return {};

          const detailAssignments = [...(snapshot.detailAssignments ?? [])];
          let assignmentIndex = detailId
            ? detailAssignments.findIndex(
                (assignment) => assignment.detailId === detailId
              )
            : -1;
          if (
            assignmentIndex < 0 &&
            accountIndex !== undefined &&
            dishId &&
            quantity !== undefined
          ) {
            assignmentIndex = detailAssignments.findIndex(
              (assignment) =>
                assignment.dishId === dishId &&
                assignment.quantity === quantity &&
                assignment.accountIndex === accountIndex
            );
          }
          const removedLocalAssignment = assignmentIndex >= 0;
          if (removedLocalAssignment) detailAssignments.splice(assignmentIndex, 1);

          const detailAccountById = { ...snapshot.detailAccountById };
          const hadIdAssignment = !!detailId && detailId in detailAccountById;
          if (detailId) delete detailAccountById[detailId];

          let linesByAccount = snapshot.linesByAccount;
          if (
            !removedLocalAssignment &&
            !hadIdAssignment &&
            accountIndex !== undefined &&
            dishId &&
            quantity !== undefined
          ) {
            const accountLines = { ...(linesByAccount[accountIndex] ?? {}) };
            const storedQuantity = accountLines[dishId];
            if (storedQuantity !== undefined) {
              if (storedQuantity <= quantity) {
                delete accountLines[dishId];
              } else {
                accountLines[dishId] = storedQuantity - quantity;
              }
              linesByAccount = {
                ...linesByAccount,
                [accountIndex]: accountLines,
              };
            }
          }

          return {
            orderSplitsById: {
              ...state.orderSplitsById,
              [orderId]: {
                ...snapshot,
                detailAccountById,
                detailAssignments,
                linesByAccount,
              },
            },
          };
        }),
      removeOrderSplit: (orderId) =>
        set((state) => {
          const orderSplitsById = { ...state.orderSplitsById };
          delete orderSplitsById[orderId];
          return { orderSplitsById };
        }),
      reset: () => set(initialState),
    }),
    {
      name: "barhub-split-accounts",
      storage: createJSONStorage(() => sessionStorage),
      skipHydration: true,
      partialize: (state) => ({
        orderSplitsById: state.orderSplitsById,
      }),
    }
  )
);

export function groupOrderDetailsByAccount(
  snapshot: SplitAccountSnapshot,
  details: components["schemas"]["OrderDetailResponse"][]
): GroupedOrderDetails {
  const byAccount: GroupedOrderDetails["byAccount"] = {};

  for (let accountIndex = 0; accountIndex < snapshot.accountCount; accountIndex += 1) {
    byAccount[accountIndex] = [];
  }

  const remaining = details.filter((detail) => {
    const accountIndex = detail.id
      ? snapshot.detailAccountById?.[detail.id]
      : undefined;
    if (
      accountIndex === undefined ||
      accountIndex < 0 ||
      accountIndex >= snapshot.accountCount
    ) {
      return true;
    }

    byAccount[accountIndex].push(detail);
    return false;
  });

  for (const assignment of snapshot.detailAssignments ?? []) {
    if (
      assignment.accountIndex < 0 ||
      assignment.accountIndex >= snapshot.accountCount
    ) {
      continue;
    }

    let detailIndex = assignment.detailId
      ? remaining.findIndex((detail) => detail.id === assignment.detailId)
      : -1;
    if (detailIndex < 0) {
      detailIndex = remaining.findIndex(
        (detail) =>
          detail.dishId === assignment.dishId &&
          detail.quantity === assignment.quantity
      );
    }
    if (detailIndex < 0) continue;
    byAccount[assignment.accountIndex].push(
      remaining.splice(detailIndex, 1)[0]
    );
  }

  for (let accountIndex = 0; accountIndex < snapshot.accountCount; accountIndex += 1) {
    for (const [dishId, quantity] of Object.entries(
      snapshot.linesByAccount[accountIndex] ?? {}
    )) {
      const detailIndex = remaining.findIndex(
        (detail) => detail.dishId === dishId && detail.quantity === quantity
      );
      if (detailIndex < 0) continue;
      byAccount[accountIndex].push(remaining.splice(detailIndex, 1)[0]);
    }
  }

  return { byAccount, unassigned: remaining };
}
