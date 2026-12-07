"use client";

import { useMemo } from "react";
import { Lock, LockOpen } from "lucide-react";
import { cn } from "cn";
import {
  createDataColumnHelper,
  DataTable,
  type DataTableSort,
} from "@/components/tables/data-table";
import { usePagination } from "@/lib/hooks/usePagination";
import { formatDateTime } from "@/lib/utils/dates";
import { formatAmount } from "@/lib/utils/money";
import type { components } from "@/types/api";

type CajaResponse = components["schemas"]["CajaResponse"];

const columnHelper = createDataColumnHelper<CajaResponse>();

function compareText(a?: string, b?: string) {
  return (a ?? "").localeCompare(b ?? "", "es", { sensitivity: "base" });
}

function compareDate(a?: string, b?: string) {
  return new Date(a ?? 0).getTime() - new Date(b ?? 0).getTime();
}

function sortRows(rows: CajaResponse[], sort?: DataTableSort) {
  if (!sort) return rows;
  const factor = sort.desc ? -1 : 1;
  return [...rows].sort((a, b) => {
    switch (sort.id) {
      case "responsableName":
        return factor * compareText(a.responsableName, b.responsableName);
      case "status":
        return factor * compareText(a.status, b.status);
      case "closedAt":
        return factor * compareDate(a.closedAt, b.closedAt);
      case "monto":
        return factor * ((a.monto ?? 0) - (b.monto ?? 0));
      case "openedAt":
      default:
        return factor * compareDate(a.openedAt, b.openedAt);
    }
  });
}

function shortId(id?: string) {
  return id ? `#${id.slice(0, 8).toUpperCase()}` : "—";
}

function CajaStatusBadge({ status }: { status?: string }) {
  const isOpen = status === "ABIERTA";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold",
        isOpen
          ? "bg-hub-neon-green/15 text-hub-neon-green"
          : "bg-muted text-muted-foreground"
      )}
    >
      {isOpen ? <LockOpen className="size-3" /> : <Lock className="size-3" />}
      {isOpen ? "Abierta" : "Cerrada"}
    </span>
  );
}

interface CajaHistoryTableProps {
  rows: CajaResponse[];
  loading: boolean;
  emptyLabel: string;
}

export function CajaHistoryTable({
  rows,
  loading,
  emptyLabel,
}: CajaHistoryTableProps) {
  const {
    pageIndex,
    pageSize,
    sort,
    goToPage,
    changePageSize,
    changeSort,
  } = usePagination({ defaultSort: { id: "openedAt", desc: true } });

  const sortedRows = useMemo(() => sortRows(rows, sort), [rows, sort]);

  const pageCount = Math.max(Math.ceil(sortedRows.length / pageSize), 0);
  const safePageIndex = Math.min(pageIndex, Math.max(pageCount - 1, 0));
  const pageRows = sortedRows.slice(
    safePageIndex * pageSize,
    safePageIndex * pageSize + pageSize
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor("id", {
        header: "Turno",
        cell: (info) => (
          <span className="font-mono text-xs font-medium text-foreground">
            {shortId(info.getValue())}
          </span>
        ),
        meta: { sortable: false },
      }),
      columnHelper.accessor("responsableName", {
        header: "Responsable",
        cell: (info) => {
          const caja = info.row.original;
          return (
            <div className="flex flex-col">
              <span className="font-medium text-foreground">
                {caja.responsableName ?? "Sin nombre"}
              </span>
              <span className="text-xs text-muted-foreground">
                Documento {caja.responsableDocument ?? "—"}
              </span>
            </div>
          );
        },
      }),
      columnHelper.accessor("status", {
        header: "Estado",
        cell: (info) => <CajaStatusBadge status={info.getValue()} />,
      }),
      columnHelper.accessor("openedAt", {
        header: "Apertura",
        cell: (info) => (
          <span className="text-muted-foreground">
            {formatDateTime(info.getValue())}
          </span>
        ),
      }),
      columnHelper.accessor("closedAt", {
        header: "Cierre",
        cell: (info) => (
          <span className="text-muted-foreground">
            {info.getValue() ? formatDateTime(info.getValue()) : "En curso"}
          </span>
        ),
      }),
      columnHelper.accessor("monto", {
        header: "Monto",
        cell: (info) => {
          const caja = info.row.original;
          return (
            <div className="flex flex-col items-end">
              <span className="font-medium tabular-nums text-foreground">
                {formatAmount(info.getValue())}
              </span>
              {caja.status === "ABIERTA" && (
                <span className="text-xs text-muted-foreground">
                  Acumulado parcial
                </span>
              )}
            </div>
          );
        },
        meta: { align: "right" },
      }),
    ],
    []
  );

  const onSortChange = (next: DataTableSort | undefined) => changeSort(next);

  return (
    <DataTable
      exportData={{
        filename: "turnos-de-caja",
        headers: ["Turno", "Responsable", "Documento", "Estado", "Apertura", "Cierre", "Monto (BOB)"],
        rows: sortedRows.map((row) => [
          row.id, row.responsableName, row.responsableDocument, row.status,
          formatDateTime(row.openedAt), formatDateTime(row.closedAt), row.monto,
        ]),
      }}
      columns={columns}
      data={pageRows}
      getRowId={(row) => row.id ?? row.openedAt ?? "caja"}
      pageIndex={safePageIndex}
      pageSize={pageSize}
      pageCount={pageCount}
      totalElements={sortedRows.length}
      sort={sort}
      onSortChange={onSortChange}
      onPageChange={goToPage}
      onPageSizeChange={changePageSize}
      loading={loading}
      emptyLabel={emptyLabel}
      containerClassName="scrollbar-hub"
    />
  );
}
