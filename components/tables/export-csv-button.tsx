"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { serializeCsv, type CsvExport } from "@/lib/utils/csv";

export function ExportCsvButton({ data, disabled }: { data: CsvExport; disabled?: boolean }) {
  const [exporting, setExporting] = useState<"filtered" | "all" | null>(null);

  async function download(scope: "filtered" | "all") {
    setExporting(scope);
    try {
      const source = scope === "all" ? data.allRows ?? data.rows : data.rows;
      const rows = typeof source === "function" ? await source() : source;
      if (!rows.length) {
        toast.info("No hay registros para exportar con los filtros actuales.");
        return;
      }

      const blob = new Blob([serializeCsv(data.headers, rows)], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${data.filename}${data.allRows ? (scope === "all" ? "-completo" : "-filtrado") : ""}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("No se pudo exportar la tabla. Intenta nuevamente.");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || !!exporting || (Array.isArray(data.rows) && !data.rows.length)}
        onClick={() => void download("filtered")}
      >
        <Download aria-hidden="true" />
        {exporting === "filtered" ? "Exportando…" : data.allRows ? "CSV filtrado" : "Descargar CSV"}
      </Button>
      {data.allRows && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !!exporting || (Array.isArray(data.allRows) && !data.allRows.length)}
          onClick={() => void download("all")}
        >
          <Download aria-hidden="true" />
          {exporting === "all" ? "Exportando…" : "CSV completo"}
        </Button>
      )}
    </div>
  );
}
