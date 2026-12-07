export type CsvCell = string | number | boolean | null | undefined;

type CsvRows = readonly (readonly CsvCell[])[] | (() => Promise<readonly (readonly CsvCell[])[]>);

export interface CsvExport {
  filename: string;
  headers: readonly string[];
  rows: CsvRows;
  allRows?: CsvRows;
}

function escapeCell(value: CsvCell) {
  if (value == null) return '""';
  if (typeof value === "number") return String(value).replace(".", ",");
  const text = String(value);
  const safe = /^[\t\r\n]|^\s*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function serializeCsv(headers: readonly string[], rows: readonly (readonly CsvCell[])[]) {
  return "\uFEFF" + [headers, ...rows].map((row) => row.map(escapeCell).join(";")).join("\r\n");
}

export async function collectExportPages<T>(load: (page: number, size: number) => Promise<{
  content?: T[];
  totalPages?: number;
}>) {
  const size = 100;
  const first = await load(0, size);
  const rows = [...(first.content ?? [])];

  for (let page = 1; page < (first.totalPages ?? 1); page++) {
    const next = await load(page, size);
    rows.push(...(next.content ?? []));
  }

  return rows;
}
