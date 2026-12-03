"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "./button";
import { cn } from "./cn";
import type { NavLink } from "./site-header";

/** Shared by portal and admin. Agent: pass only links the user has permission to see. */
export function PortalShell({ title, groups, children }: { title: string; groups: { label: string; links: NavLink[] }[]; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const all = groups.flatMap((g) => g.links.map((l) => l.href));
  const active = all.filter((h) => path === h || path.startsWith(h + "/")).sort((a, b) => b.length - a.length)[0];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="no-print bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <div className="flex h-16 items-center justify-between px-4">
          <p className="text-small font-semibold">{title}</p>
          <Button variant="ghost" className="text-sidebar-foreground hover:bg-sidebar-accent lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</Button>
        </div>
        <nav aria-label={title} className={cn("px-2 pb-4 lg:block", !open && "hidden")}>
          {groups.map((g) => (
            <div key={g.label} className="mb-4">
              <p className="px-2 pb-1 text-caption text-sidebar-muted">{g.label}</p>
              {g.links.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} aria-current={active === l.href ? "page" : undefined}
                  className="block rounded-control px-2 py-2 text-small transition-colors duration-[120ms] hover:bg-sidebar-accent aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium">
                  {l.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <main id="main" className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
