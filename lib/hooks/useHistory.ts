"use client";

import { useQuery } from "@tanstack/react-query";
import { endOfDay, startOfDay } from "date-fns";
import { paymentsApi } from "@/lib/api/payments";
import type { components } from "@/types/api";

type PaymentResponse = components["schemas"]["PaymentResponse"];

const PAGE_SIZE = 200;
const MAX_PAGES = 50;

// Trae los pagos CONFIRMADOS entre dos fechas. El backend los entrega del más reciente al más antiguo,
// así que se pide página por página y se corta apenas aparece un pago anterior al rango.
export function useConfirmedPayments(from: Date | null, to: Date | null) {
  const start = from ? startOfDay(from).getTime() : null;
  const end = to ? endOfDay(to).getTime() : null;
  const validRange = start !== null && end !== null && start <= end;

  return useQuery({
    queryKey: ["payments", "history", start, end],
    enabled: validRange,
    queryFn: async () => {
      const found: PaymentResponse[] = [];
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const data = await paymentsApi.list({
          status: "CONFIRMED",
          page,
          size: PAGE_SIZE,
          sort: ["paymentDate,desc"],
        });
        const rows = data.content ?? [];
        let reachedOlder = false;
        for (const payment of rows) {
          const time = payment.paymentDate
            ? new Date(payment.paymentDate).getTime()
            : Number.NaN;
          if (Number.isNaN(time)) continue;
          if (time < (start as number)) {
            reachedOlder = true;
            continue;
          }
          if (time <= (end as number)) found.push(payment);
        }
        const isLast = data.last ?? rows.length < PAGE_SIZE;
        if (reachedOlder || isLast) break;
      }
      return found;
    },
  });
}
