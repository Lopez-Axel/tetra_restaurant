"use client";

import { useMemo } from "react";
import { BadgeCheck, Eye, UserX } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  createDataColumnHelper,
  DataTable,
  type DataTableSort,
} from "@/components/tables/data-table";
import { usePagination } from "@/lib/hooks/usePagination";
import { formatDateTime } from "@/lib/utils/dates";
import type { components } from "@/types/api";

type ResponsableCajaResponse =
  components["schemas"]["ResponsableCajaResponse"];

const columnHelper = createDataColumnHelper<ResponsableCajaResponse>();

function fullName(responsable: ResponsableCajaResponse) {
  const name = [responsable.firstName, responsable.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || responsable.email || "Sin nombre";
}

function compareText(a?: string, b?: string) {
  return (a ?? "").localeCompare(b ?? "", "es", { sensitivity: "base" });
}

function sortRows(rows: ResponsableCajaResponse[], sort?: DataTableSort) {
  if (!sort) return rows;
  const factor = sort.desc ? -1 : 1;
  return [...rows].sort((a, b) => {
    switch (sort.id) {
      case "email":
        return factor * compareText(a.email, b.email);
      case "documentNumber":
        return factor * compareText(a.documentNumber, b.documentNumber);
      case "position":
        return factor * compareText(a.position, b.position);
      case "active":
        return factor * (Number(a.active !== false) - Number(b.active !== false));
      case "createdAt":
        return (
          factor *
          (new Date(a.createdAt ?? 0).getTime() -
            new Date(b.createdAt ?? 0).getTime())
        );
      case "firstName":
      default:
        return factor * compareText(fullName(a), fullName(b));
    }
  });
}

function ActiveBadge({ active }: { active?: boolean }) {
  const isActive = active !== false;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold",
        isActive
          ? "bg-hub-neon-green/15 text-hub-neon-green"
          : "bg-hub-neon-red/15 text-hub-neon-red"
      )}
    >
      {isActive ? (
        <BadgeCheck className="size-3" />
      ) : (
        <UserX className="size-3" />
      )}
      {isActive ? "Activo" : "Inactivo"}
    </span>
  );
}

interface ResponsablesTableProps {
  rows: ResponsableCajaResponse[];
  allRows: ResponsableCajaResponse[];
  loading: boolean;
  emptyLabel: string;
  onView: (responsable: ResponsableCajaResponse) => void;
}

export function ResponsablesTable({
  rows,
  allRows,
  loading,
  emptyLabel,
  onView,
}: ResponsablesTableProps) {
  const {
    pageIndex,
    pageSize,
    sort,
    goToPage,
    changePageSize,
    changeSort,
  } = usePagination({ defaultSort: { id: "firstName", desc: false } });

  const sortedRows = useMemo(() => sortRows(rows, sort), [rows, sort]);

  const pageCount = Math.max(Math.ceil(sortedRows.length / pageSize), 0);
  const safePageIndex = Math.min(pageIndex, Math.max(pageCount - 1, 0));
  const pageRows = sortedRows.slice(
    safePageIndex * pageSize,
    safePageIndex * pageSize + pageSize
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor("firstName", {
        header: "Responsable",
        cell: (info) => {
          const responsable = info.row.original;
          return (
            <div className="flex flex-col">
              <span className="font-medium text-foreground">
                {fullName(responsable)}
              </span>
              <span className="text-xs text-muted-foreground">
                {responsable.email ?? "Sin correo"}
              </span>
            </div>
          );
        },
      }),
      columnHelper.accessor("documentNumber", {
        header: "Documento",
        cell: (info) => {
          const responsable = info.row.original;
          return (
            <div className="flex flex-col">
              <span className="font-medium text-foreground">
                {responsable.documentNumber ?? "—"}
              </span>
              <span className="text-xs text-muted-foreground">
                {responsable.documentType ?? "Sin tipo"}
              </span>
            </div>
          );
        },
      }),
      columnHelper.accessor("phone", {
        header: "Teléfono",
        cell: (info) => (
          <span className="text-muted-foreground">
            {info.getValue() ?? "—"}
          </span>
        ),
        meta: { sortable: false },
      }),
      columnHelper.accessor("position", {
        header: "Cargo",
        cell: (info) => (
          <span className="text-muted-foreground">
            {info.getValue() ?? "—"}
          </span>
        ),
      }),
      columnHelper.accessor("active", {
        header: "Estado",
        cell: (info) => <ActiveBadge active={info.getValue()} />,
      }),
      columnHelper.accessor("createdAt", {
        header: "Alta",
        cell: (info) => (
          <span className="text-muted-foreground">
            {formatDateTime(info.getValue())}
          </span>
        ),
      }),
      columnHelper.display({
        id: "actions",
        header: () => <span className="sr-only">Acciones</span>,
        cell: (info) => (
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Ver ${fullName(info.row.original)}`}
              onClick={() => onView(info.row.original)}
              className="text-hub-electric-soft hover:bg-primary/15 hover:text-hub-electric-soft"
            >
              <Eye />
            </Button>
          </div>
        ),
        meta: { sortable: false, align: "right" },
      }),
    ],
    [onView]
  );

  const exportRow = (row: ResponsableCajaResponse) => [
    fullName(row), row.email, row.documentType, row.documentNumber, row.phone,
    row.position, row.active == null ? undefined : row.active ? "Activo" : "Inactivo",
    formatDateTime(row.createdAt),
  ];

  const onSortChange = (next: DataTableSort | undefined) => changeSort(next);

  return (
    <DataTable
      exportData={{
        filename: "responsables-de-caja",
        headers: ["Responsable", "Correo", "Tipo de documento", "Documento", "Teléfono", "Cargo", "Estado", "Alta"],
        rows: sortedRows.map(exportRow),
        allRows: sortRows(allRows, sort).map(exportRow),
      }}
      columns={columns}
      data={pageRows}
      getRowId={(row) => row.id ?? row.userId ?? row.email ?? "responsable"}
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
