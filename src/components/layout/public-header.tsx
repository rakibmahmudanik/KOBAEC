"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ShieldCheck } from "lucide-react";

import { PUBLIC_NAV } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { KobaecWordmark } from "@/components/layout/brand";
import { cn } from "@/lib/utils";

export function PublicHeader({
  session,
}: {
  session: { name: string; dashboardHref: string } | null;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">
        <Link href="/" aria-label="KOBAEC home">
          <KobaecWordmark logoClassName="h-12 sm:h-13 w-auto" />
        </Link>

        <nav className="ml-auto hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {PUBLIC_NAV.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-2.5 py-2 text-sm transition-colors",
                  active
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-2">
          {session ? (
            <Button asChild size="sm" className="hidden h-10 px-4 sm:inline-flex">
              <Link href={session.dashboardHref} prefetch={false}>
                Go to dashboard
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden h-10 sm:inline-flex">
                <Link href="/login">Member login</Link>
              </Button>
              <Button asChild size="sm" className="hidden h-10 px-4 sm:inline-flex">
                <Link href="/apply">Apply for membership</Link>
              </Button>
            </>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-border bg-background lg:hidden" aria-label="Mobile">
          <ul className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
            {PUBLIC_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  className="block rounded-md px-2 py-2.5 text-sm hover:bg-accent"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="mt-2 flex gap-2 border-t border-border pt-3">
              {session ? (
                <Button asChild size="sm" className="flex-1">
                  <Link href={session.dashboardHref} prefetch={false}>
                    Dashboard
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm" className="flex-1">
                    <Link href="/login">Member login</Link>
                  </Button>
                  <Button asChild size="sm" className="flex-1">
                    <Link href="/apply">Apply</Link>
                  </Button>
                </>
              )}
            </li>
          </ul>
        </nav>
      )}

      {/* Persistent verification entry point — the single most common public task. */}
      <div className="border-t border-border bg-brand-50 dark:bg-brand-950/40">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <ShieldCheck
            className="size-3.5 shrink-0 text-brand-700 dark:text-brand-300"
            aria-hidden="true"
          />
          <span className="text-brand-900 dark:text-brand-100">
            Dealing with an agency? Confirm its KOBAEC membership before you pay.
          </span>
          <Link
            href="/verify"
            className="ml-auto shrink-0 font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-200"
          >
            Verify now
          </Link>
        </div>
      </div>
    </header>
  );
}
