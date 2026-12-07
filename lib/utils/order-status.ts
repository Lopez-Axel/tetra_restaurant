import { readableOn } from "@/lib/utils/table-status";

export type OrderStatusName =
  | "PENDING"
  | "IN_PROGRESS"
  | "SERVED"
  | "CLOSED"
  | "CANCELLED";

export const ORDER_STATUS_NAMES: OrderStatusName[] = [
  "PENDING",
  "IN_PROGRESS",
  "SERVED",
  "CLOSED",
  "CANCELLED",
];

export const ORDER_STATUS_LABELS: Record<OrderStatusName, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En proceso",
  SERVED: "Servido",
  CLOSED: "Cerrado",
  CANCELLED: "Cancelado",
};

export const ORDER_STATUS_DEFAULT_COLORS: Record<OrderStatusName, string> = {
  PENDING: "#F59E0B",
  IN_PROGRESS: "#3B82F6",
  SERVED: "#10B981",
  CLOSED: "#6B7280",
  CANCELLED: "#EF4444",
};

const FALLBACK_COLOR = "#a6aed6";

export interface OrderStatusUi {
  name: string;
  label: string;
  color: string;
  text: string;
}

export function orderStatusLabel(name: string | undefined): string {
  if (name && name in ORDER_STATUS_LABELS) return ORDER_STATUS_LABELS[name as OrderStatusName];
  return name ?? "Sin estado";
}

export function resolveOrderStatus(
  name: string | undefined,
  colorHex?: string
): OrderStatusUi {
  if (!name) {
    return {
      name: "",
      label: "Sin estado",
      color: FALLBACK_COLOR,
      text: readableOn(FALLBACK_COLOR),
    };
  }
  const isEnum = ORDER_STATUS_NAMES.includes(name as OrderStatusName);
  const color =
    colorHex ?? (isEnum ? ORDER_STATUS_DEFAULT_COLORS[name as OrderStatusName] : FALLBACK_COLOR);
  return {
    name,
    label: orderStatusLabel(name),
    color,
    text: readableOn(color),
  };
}

export function isOpenOrder(name: string | undefined): boolean {
  return name === "PENDING" || name === "IN_PROGRESS" || name === "SERVED";
}
export function orderStatusActions(name?: string): {
  advance: "IN_PROGRESS" | "SERVED";
  advanceLabel: string;
} | null {
  switch (name) {
    case "PENDING":
      return { advance: "IN_PROGRESS", advanceLabel: "Poner en proceso" };
    case "IN_PROGRESS":
      return { advance: "SERVED", advanceLabel: "Servir pedido" };
    default:
      return null;
  }
}
