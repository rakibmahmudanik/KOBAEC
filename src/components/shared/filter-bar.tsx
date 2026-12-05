"use client";

import * as React from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * URL-driven search box. Debounced so typing does not fire a request per
 * keystroke; writes to the query string so the server component re-renders
 * with fresh data and the view stays shareable.
 */
export function SearchInput({
  placeholder = "Search…",
  paramName = "q",
  className,
}: {
  placeholder?: string;
  paramName?: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fieldId = React.useId();
  const [value, setValue] = React.useState(searchParams.get(paramName) ?? "");

  React.useEffect(() => {
    const currentVal = searchParams.get(paramName) ?? "";
    if (value === currentVal) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(paramName, value);
      else params.delete(paramName);
      params.delete("page"); // a new query resets to page 1

      const next = params.toString();
      const current = searchParams.toString();
      if (next !== current) {
        router.replace(`${pathname}${next ? `?${next}` : ""}`, { scroll: false });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [value, paramName, pathname, router, searchParams]);

  return (
    <div className={cn("relative w-full sm:min-w-60 sm:flex-1", className)}>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id={fieldId}
        name={paramName}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 rounded-full border-transparent bg-card pl-10 pr-9 text-sm shadow-ds-card hover:border-border focus-visible:border-ring"
      />
      {value && (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export type FilterOption = { value: string; label: string };

/** Single-select dropdown that writes its value into the query string. */
export function FilterSelect({
  paramName,
  label,
  options,
  allLabel = "All",
  className,
}: {
  paramName: string;
  label: string;
  options: FilterOption[];
  allLabel?: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fieldId = React.useId();
  const current = searchParams.get(paramName) ?? "";

  function onChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(paramName, value);
    else params.delete(paramName);
    params.delete("page");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <Select
      id={fieldId}
      name={paramName}
      value={current}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={cn(
        "h-11 w-full rounded-full border-transparent bg-card px-4 pr-10 text-sm font-medium shadow-ds-card hover:border-border focus-visible:border-ring sm:w-auto sm:min-w-40",
        className,
      )}
    >
      <option value="">{allLabel}</option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </Select>
  );
}

export function FilterBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hasFilters = Array.from(searchParams.keys()).some((k) => k !== "page");

  return (
    <div
      className={cn(
        "mb-6 rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift",
        className,
      )}
    >
      <div className="flex flex-col gap-2 rounded-ds-photo bg-muted p-2 sm:flex-row sm:flex-wrap sm:items-center">
        {children}
        {hasFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.replace(pathname, { scroll: false })}
            className="h-11 rounded-full border-transparent bg-card px-4 shadow-ds-pill hover:bg-accent"
          >
            <X className="size-3.5" />
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
