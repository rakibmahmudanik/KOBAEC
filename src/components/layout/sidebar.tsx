"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ExternalLink } from "lucide-react";

import { cn } from "@/lib/utils";
import type { NavSection } from "@/lib/navigation";
import { NAV_ICONS } from "@/lib/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KobaecMark } from "@/components/layout/brand";

export type NavBadges = Partial<Record<string, number>>;

/**
 * Dashboard sidebar. Fixed rail on desktop, slide-over sheet on mobile —
 * one component drives both so the navigation never drifts between them.
 */
export function Sidebar({
  sections,
  badges = {},
  subtitle,
}: {
  sections: NavSection[];
  badges?: NavBadges;
  subtitle: string;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  // Route change closes the mobile sheet.
  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card px-4 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </Button>
        <Link href="/" className="flex items-center gap-2">
          <KobaecMark className="size-7" />
          <span className="text-sm font-semibold">KOBAEC</span>
        </Link>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "z-50 flex w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground",
          "fixed inset-y-0 left-0 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <KobaecMark className="size-8 shrink-0" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-tight">KOBAEC</span>
              <span className="block truncate text-[11px] leading-tight text-sidebar-muted">
                {subtitle}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
            className="rounded p-1 text-sidebar-muted hover:text-sidebar-foreground lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main">
          {sections.map((section, i) => (
            <div key={section.title ?? `section-${i}`} className={cn(i > 0 && "mt-5")}>
              {section.title && (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-muted">
                  {section.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const active =
                    item.href === "/admin" || item.href === "/portal"
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
                  const count = item.badgeKey ? badges[item.badgeKey] : undefined;
                  const Icon = NAV_ICONS[item.icon];

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        prefetch={false}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                          active
                            ? "bg-sidebar-accent font-medium text-sidebar-foreground"
                            : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                        )}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>

                        {typeof count === "number" && count > 0 && (
                          <Badge variant="danger" className="shrink-0 px-1.5 py-0 text-[10px]">
                            {count > 99 ? "99+" : count}
                          </Badge>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <Link
            href="/"
            prefetch={false}
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-sidebar-muted transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            View public website
          </Link>
        </div>
      </aside>
    </>
  );
}
