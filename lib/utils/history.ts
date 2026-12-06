import { addDays, endOfDay, format, startOfDay } from "date-fns";
import type { components } from "@/types/api";

type PaymentResponse = components["schemas"]["PaymentResponse"];

export interface DishRanking {
  key: string;
  dishName: string;
  quantity: number;
  revenue: number;
}

export interface HistorySummary {
  payments: number;
  total: number;
  dishUnits: number;
}

// Convierte "2026-11-29" (input date) en una fecha local, sin el desfase de zona horaria de new Date(string)
export function fromInputDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  const valid =
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day;
  return valid ? date : null;
}

export function toInputDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function todayInput(): string {
  return toInputDate(new Date());
}

export function daysAgoInput(days: number): string {
  return toInputDate(addDays(new Date(), -days));
}

export function monthStartInput(): string {
  const now = new Date();
  return toInputDate(new Date(now.getFullYear(), now.getMonth(), 1));
}

export function paymentTime(payment: PaymentResponse): number {
  return payment.paymentDate ? new Date(payment.paymentDate).getTime() : NaN;
}

// Deja solo los pagos cuya fecha cae entre el inicio del día "from" y el fin del día "to"
export function filterByRange(
  payments: PaymentResponse[],
  from: Date,
  to: Date
): PaymentResponse[] {
  const start = startOfDay(from).getTime();
  const end = endOfDay(to).getTime();
  return payments.filter((payment) => {
    const time = paymentTime(payment);
    return !Number.isNaN(time) && time >= start && time <= end;
  });
}

export function sortByTime(
  payments: PaymentResponse[],
  direction: "asc" | "desc"
): PaymentResponse[] {
  const factor = direction === "asc" ? 1 : -1;
  return [...payments].sort((a, b) => (paymentTime(a) - paymentTime(b)) * factor);
}

export function summarize(payments: PaymentResponse[]): HistorySummary {
  let total = 0;
  let dishUnits = 0;
  for (const payment of payments) {
    total += payment.amount ?? 0;
    for (const item of payment.items ?? []) dishUnits += item.quantity ?? 0;
  }
  return { payments: payments.length, total, dishUnits };
}

// Platos más consumidos primero; a igualdad de cantidad, el que más dinero generó
export function rankDishes(payments: PaymentResponse[]): DishRanking[] {
  const byDish = new Map<string, DishRanking>();
  for (const payment of payments) {
    for (const item of payment.items ?? []) {
      const name = item.dishName ?? "Plato sin nombre";
      const key = item.dishId ?? name;
      const current = byDish.get(key) ?? {
        key,
        dishName: name,
        quantity: 0,
        revenue: 0,
      };
      current.quantity += item.quantity ?? 0;
      current.revenue += item.subtotal ?? 0;
      byDish.set(key, current);
    }
  }
  return [...byDish.values()].sort(
    (a, b) =>
      b.quantity - a.quantity ||
      b.revenue - a.revenue ||
      a.dishName.localeCompare(b.dishName, "es")
  );
}

export function describeItems(payment: PaymentResponse): string {
  const items = payment.items ?? [];
  if (items.length === 0) return "—";
  return items.map((item) => `${item.quantity ?? 0}× ${item.dishName ?? "Plato"}`).join(", ");
}
