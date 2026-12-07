"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ClipboardList, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OrdersTable } from "@/components/orders/orders-table";
import { useOrderStatusStream } from "@/lib/hooks/useOrderStatusStream";
import { useRestaurantTables } from "@/lib/hooks/useTables";

function PedidosView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tableId = searchParams.get("tableId") ?? undefined;

  const tablesQuery = useRestaurantTables();
  const tables = tablesQuery.data ?? [];

  useOrderStatusStream();

  const onTableChange = (value: string | null) => {
    const next = new URLSearchParams(searchParams.toString());
    if (value && value !== "ALL") {
      next.set("tableId", value);
    } else {
      next.delete("tableId");
    }
    const query = next.toString();
    router.replace(query ? `/pedidos?${query}` : "/pedidos");
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/40">
            <ClipboardList className="size-5 text-hub-electric-soft" />
          </span>
          <div>
            <h1 className="font-title text-3xl font-bold text-foreground">
              Pedidos
            </h1>
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 animate-pulse rounded-full bg-hub-neon-green" />
              En vivo vía SSE
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/pedidos/carrusel" />}>
            Ver carrusel
          </Button>
          <Button
            size="lg"
            render={<Link href="/pedidos/nuevo" />}
            nativeButton={false}
            data-icon="inline-start"
            className="w-full sm:w-auto"
          >
            <Plus />
            Nuevo pedido
          </Button>
        </div>
      </header>

      <div className="@container min-w-0 space-y-4">
        <Card className="bg-card py-0 ring-1 ring-border">
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="flex w-full items-center gap-3 sm:w-auto">
              <label
                htmlFor="filter-table"
                className="text-sm text-muted-foreground"
              >
                Mesa
              </label>
              <Select
                value={tableId ?? "ALL"}
                onValueChange={(value) => onTableChange(value ?? null)}
              >
                <SelectTrigger
                  id="filter-table"
                  className="w-full sm:w-56"
                  aria-label="Filtrar por mesa"
                >
                  <SelectValue placeholder="Todas las mesas">
                    {(value: string | null) => {
                      if (value && value !== "ALL") {
                        const table = tables.find((t) => t.id === value);
                        if (table) return `Mesa ${table.number}`;
                      }
                      return null;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas las mesas</SelectItem>
                  {tables.map((table) => (
                    <SelectItem key={table.id} value={table.id}>
                      Mesa {table.number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <OrdersTable tableId={tableId} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function PedidosPage() {
  return (
    <Suspense fallback={null}>
      <PedidosView />
    </Suspense>
  );
}