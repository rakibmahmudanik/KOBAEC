import type { ReactNode } from "react";
import { cn } from "./cn";

export type Column<T> = { header: string; cell: (row: T) => ReactNode; numeric?: boolean };

/** Table on desktop, stacked records below md. */
export function DataTable<T>({ caption, columns, rows, rowKey }: { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string }) {
  return (
    <div className="overflow-hidden rounded-card border bg-card">
      <table className="w-full text-small max-md:block">
        <caption className="sr-only">{caption}</caption>
        <thead className="max-md:hidden">
          <tr className="border-b bg-muted">
            {columns.map((c) => <th key={c.header} scope="col" className={cn("px-4 py-3 text-left font-medium text-muted-foreground", c.numeric && "text-right")}>{c.header}</th>)}
          </tr>
        </thead>
        <tbody className="max-md:block">
          {rows.map((r) => (
            <tr key={rowKey(r)} className="border-b transition-colors duration-[120ms] last:border-0 hover:bg-accent max-md:block max-md:py-3">
              {columns.map((c) => (
                <td key={c.header} className={cn("px-4 py-3 max-md:flex max-md:justify-between max-md:gap-4 max-md:py-1", c.numeric && "md:text-right")}>
                  <span className="text-muted-foreground md:hidden">{c.header}</span>
                  <span>{c.cell(r)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
