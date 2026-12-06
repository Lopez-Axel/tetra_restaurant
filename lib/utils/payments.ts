import type { components } from "@/types/api";

export type PaymentStatus = NonNullable<
  components["schemas"]["PaymentStatusRequest"]["name"]
>;
export type PaymentMethod = NonNullable<
  components["schemas"]["PaymentCreateRequest"]["paymentMethod"]
>;

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pendiente",
  CLOSED: "Cerrado",
  CONFIRMED: "Confirmado",
  FAILED: "Fallido",
  EXPIRED: "Expirado",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  QR: "Código QR",
};

export const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  PENDING:
    "bg-hub-electric-soft/15 text-hub-electric-soft ring-1 ring-hub-electric-soft/40",
  CLOSED: "bg-muted text-muted-foreground ring-1 ring-border",
  CONFIRMED:
    "bg-hub-neon-green/15 text-hub-neon-green ring-1 ring-hub-neon-green/40",
  FAILED: "bg-hub-neon-red/15 text-hub-neon-red ring-1 ring-hub-neon-red/40",
  EXPIRED: "bg-muted text-muted-foreground ring-1 ring-border",
};

export function paymentStatusLabel(status?: string): string {
  if (status && status in PAYMENT_STATUS_LABELS) {
    return PAYMENT_STATUS_LABELS[status as PaymentStatus];
  }
  return status ?? "Sin estado";
}

export function paymentMethodLabel(method?: string): string {
  if (method && method in PAYMENT_METHOD_LABELS) {
    return PAYMENT_METHOD_LABELS[method as PaymentMethod];
  }
  return method ?? "—";
}
