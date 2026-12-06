import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  /** Renders the cell. Receives the whole row so it can compose badges/links. */
  cell: (row: T) => React.ReactNode;
  className?: string;
  /** Hidden below the md breakpoint to keep mobile tables readable. */
  hideOnMobile?: boolean;
};

/**
 * Server-rendered table. Sorting and filtering are driven by URL search
 * params rather than client state, so any view is shareable and survives a
 * refresh — and pagination stays a plain database LIMIT/OFFSET.
 */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  rowHref,
  emptyTitle = "Nothing to show",
  emptyDescription,
  emptyAction,
  className,
}: {
  columns: Column<T>[];
  rows: T[];
  rowHref?: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  className?: string;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <Table className={className}>
      <TableHeader>
        <TableRow>
          {columns.map((col) => (
            <TableHead
              key={col.key}
              className={cn(col.className, col.hideOnMobile && "hidden md:table-cell")}
            >
              {col.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            {columns.map((col, i) => {
              const content = col.cell(row);
              return (
                <TableCell
                  key={col.key}
                  className={cn(col.className, col.hideOnMobile && "hidden md:table-cell")}
                >
                  {/* Only the first cell is the row link — keeps nested
                      buttons in other cells clickable. */}
                  {i === 0 && rowHref ? (
                    <Link
                      href={rowHref(row)}
                      prefetch={false}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  baseUrl,
  searchParams = {},
}: {
  page: number;
  pageSize: number;
  total: number;
  baseUrl: string;
  searchParams?: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const buildUrl = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      if (v && k !== "page") params.set(k, v);
    }
    params.set("page", String(p));
    return `${baseUrl}?${params.toString()}`;
  };

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex flex-col items-center justify-between gap-3 text-sm sm:flex-row"
    >
      <p className="text-muted-foreground">
        Showing <span className="font-medium text-foreground">{from}</span>–
        <span className="font-medium text-foreground">{to}</span> of{" "}
        <span className="font-medium text-foreground">{total}</span>
      </p>

      <div className="flex items-center gap-1">
        <PageLink
          href={buildUrl(page - 1)}
          disabled={page <= 1}
          label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </PageLink>

        <span className="px-3 text-xs text-muted-foreground">
          Page {page} of {totalPages}
        </span>

        <PageLink
          href={buildUrl(page + 1)}
          disabled={page >= totalPages}
          label="Next page"
        >
          <ChevronRight className="size-4" />
        </PageLink>
      </div>
    </nav>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const classes =
    "inline-flex size-9 items-center justify-center rounded-ds-control border border-border bg-card shadow-ds-card transition-colors";

  if (disabled) {
    return (
      <span className={cn(classes, "opacity-40")} aria-disabled="true">
        {children}
      </span>
    );
  }

  return (
    <Link href={href} prefetch={false} aria-label={label} className={cn(classes, "hover:bg-accent")}>
      {children}
    </Link>
  );
}
