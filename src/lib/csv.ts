/**
 * CSV generation for report exports.
 *
 * Values are quoted and internal quotes doubled per RFC 4180. Fields that
 * begin with =, +, - or @ are prefixed with a tab so spreadsheet software
 * treats them as text rather than executing them as a formula — a real
 * injection route when the data came from a public application form.
 *
 * A plain negative number is exempt. It cannot be a formula, and neutralising
 * it would turn a financial column into text that no longer sums — the guard
 * would be breaking exactly the file it is meant to protect. The exemption is
 * a strict numeric match, so "-1+1" or "-SUM(A1)" is still escaped.
 */

export type CsvColumn<T> = {
  header: string;
  value: (row: T) => string | number | boolean | Date | null | undefined;
};

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const header = columns.map((c) => escapeCell(c.header)).join(",");

  const body = rows.map((row) =>
    columns.map((column) => escapeCell(formatValue(column.value(row)))).join(","),
  );

  // BOM so Excel opens UTF-8 correctly — Bangla agency names otherwise mangle.
  return `﻿${[header, ...body].join("\r\n")}\r\n`;
}

function formatValue(
  value: string | number | boolean | Date | null | undefined,
): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

/** A signed decimal and nothing else — no operators, no trailing characters. */
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

function escapeCell(value: string): string {
  const risky = /^[=+\-@\t\r]/.test(value) && !PLAIN_NUMBER.test(value);
  const neutralised = risky ? `\t${value}` : value;
  return `"${neutralised.replace(/"/g, '""')}"`;
}

/** Builds the Response for a CSV download. */
export function csvResponse(filename: string, csv: string): Response {
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kobaec-${filename}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
