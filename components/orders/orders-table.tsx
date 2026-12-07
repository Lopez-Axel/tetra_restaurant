"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import {
  createDataColumnHelper,
  DataTable,
  type DataTableSort,
} from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import {
  OrderStatusBadge,
  ORDER_STATUS_STYLES,
} from "@/components/orders/order-status-badge";
import { ordersApi, type OrdersListParams } from "@/lib/api/orders";
import { orderQueryKeys } from "@/lib/hooks/useOrders";
import { usePagination } from "@/lib/hooks/usePagination";
import { collectExportPages } from "@/lib/utils/csv";
import { formatDateTime } from "@/lib/utils/dates";
import { formatAmount } from "@/lib/utils/money";
import {
  ORDER_STATUS_NAMES,
  orderStatusLabel,
  type OrderStatusName,
} from "@/lib/utils/order-status";
import { cn } from "cn";
import type { components } from "@/types/api";

type OrderResponse = components["schemas"]["OrderResponse"];

const columnHelper = createDataColumnHelper<OrderResponse>();

const columns = [
  columnHelper.accessor("tableNumber", {
    id: "table.number",
    header: "Mesa",
    cell: (info) => (info.getValue() ? `Mesa ${info.getValue()}` : "—"),
  }),
  columnHelper.accessor("dateTime", {
    id: "dateTime",
    header: "Fecha",
    cell: (info) => formatDateTime(info.getValue()),
  }),
  columnHelper.accessor("waiterName", {
    header: "Mozo",
    cell: (info) => info.getValue() ?? "—",
    meta: { sortable: false },
  }),
  columnHelper.accessor("orderStatusName", {
    header: "Estado",
    cell: (info) => (
      <OrderStatusBadge
        name={info.getValue()}
        colorHex={info.row.original.colorHex}
      />
    ),
    meta: { sortable: false },
  }),
  columnHelper.accessor("total", {
    header: "Total",
    cell: (info) => (
      <span className="font-medium tabular-nums text-foreground">
        {formatAmount(info.getValue())}
      </span>
    ),
    meta: { sortable: false, align: "right" },
  }),
  columnHelper.display({
    id: "acciones",
    header: "",
    cell: (info) => (
      <Link
        href={`/pedidos/${info.row.original.id}`}
        className="text-sm font-medium text-hub-electric-soft hover:underline"
      >
        Ver
      </Link>
    ),
    meta: { sortable: false },
  }),
];

interface OrdersTableProps {
  variant?: "all" | "my";
  tableId?: string;
}

export function OrdersTable({ variant = "all", tableId }: OrdersTableProps) {
  const { pageIndex, pageSize, sort, goToPage, changePageSize, changeSort, resetPage } =
    usePagination({ defaultSort: { id: "dateTime", desc: true } });

  const [statusFilter, setStatusFilter] = useState<OrderStatusName | "ALL">("ALL");
  const [wasTableId, setWasTableId] = useState(tableId);

  if (tableId !== wasTableId) {
    setWasTableId(tableId);
    resetPage();
  }

  const allParams: OrdersListParams = {
    tableId,
    page: pageIndex,
    size: pageSize,
    sort: sort ? [`${sort.id},${sort.desc ? "desc" : "asc"}`] : undefined,
  };
  const myParams: Omit<OrdersListParams, "tableId"> = {
    page: pageIndex,
    size: pageSize,
    sort: allParams.sort,
  };

  const query = useQuery({
    queryKey:
      variant === "all"
        ? orderQueryKeys.list(allParams)
        : orderQueryKeys.my(myParams),
    queryFn: () =>
      variant === "all" ? ordersApi.list(allParams) : ordersApi.my(myParams),
    placeholderData: (previous) => previous,
  });

  const allRows = query.data?.content ?? [];
  const filteredRows =
    statusFilter === "ALL"
      ? allRows
      : allRows.filter((order) => order.orderStatusName === statusFilter);

  const countFor = (name: string) =>
    allRows.filter((order) => order.orderStatusName === name).length;

  const pageCount = query.data?.totalPages ?? 0;
  const totalElements = query.data?.totalElements ?? 0;

  async function exportOrders(filtered: boolean) {
    const params = { sort: [...(allParams.sort ?? ["dateTime,desc"]), "id,asc"] };
    const orders = await collectExportPages((page, size) => variant === "my"
      ? ordersApi.my({ ...params, page, size })
      : ordersApi.list({ ...params, tableId: filtered ? tableId : undefined, page, size })
    );
    return orders
      .filter((order) => !filtered || statusFilter === "ALL" || order.orderStatusName === statusFilter)
      .map((order) => [
        order.tableNumber, formatDateTime(order.dateTime), order.waiterName,
        orderStatusLabel(order.orderStatusName), order.total,
      ]);
  }

  const onSortChange = (next: DataTableSort | undefined) => changeSort(next);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filtrar por estado"
        >
          <Button
            size="sm"
            variant={statusFilter === "ALL" ? "default" : "outline"}
            aria-pressed={statusFilter === "ALL"}
            onClick={() => setStatusFilter("ALL")}
          >
            <ClipboardList />
            Todos
            {query.data && (
              <span className="rounded-full bg-background/20 px-1.5 text-xs tabular-nums">
                {allRows.length}
              </span>
            )}
          </Button>

          {ORDER_STATUS_NAMES.map((name) => {
            const style = ORDER_STATUS_STYLES[name];
            const active = statusFilter === name;
            return (
              <Button
                key={name}
                size="sm"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => setStatusFilter(name as OrderStatusName)}
                className={cn(!active && style?.outline)}
              >
                <span
                  className={cn(
                    "size-2 rounded-full",
                    active ? "bg-background" : (style?.dot ?? "bg-muted-foreground")
                  )}
                />
                {orderStatusLabel(name as OrderStatusName)}
                {query.data && (
                  <span className="rounded-full bg-background/20 px-1.5 text-xs tabular-nums">
                    {countFor(name)}
                  </span>
                )}
              </Button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          El filtro por estado se aplica sobre la página actual
        </p>
      </div>

      <DataTable
        exportData={{
          filename: variant === "my" ? "mis-pedidos" : "pedidos",
          headers: ["Mesa", "Fecha", "Mozo", "Estado", "Total (BOB)"],
          rows: () => exportOrders(true),
          allRows: () => exportOrders(false),
        }}
        columns={columns}
        data={filteredRows}
        getRowId={(row) => row.id ?? String(row.tableNumber)}
        pageIndex={pageIndex}
        pageSize={pageSize}
        pageCount={pageCount}
        totalElements={totalElements}
        sort={sort}
        onSortChange={onSortChange}
        onPageChange={goToPage}
        onPageSizeChange={changePageSize}
        loading={query.isLoading}
        emptyLabel="No hay pedidos"
      />
    </div>
  );
}