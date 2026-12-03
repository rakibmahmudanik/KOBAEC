"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { Button, buttonClass } from "./button";
import { cn } from "./cn";
import { Container } from "./layout";

export type NavLink = { href: string; label: string };

export function SiteHeader({
  logo,
  links,
  authLink = { href: "/login", label: "Member login" },
}: {
  logo: ReactNode;
  links: NavLink[];
  authLink?: NavLink;
}) {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  const item = (l: NavLink, extra?: string) => (
    <Link
      key={l.href}
      href={l.href}
      onClick={close}
      aria-current={path === l.href || path.startsWith(l.href + "/") ? "page" : undefined}
      className={cn(
        "text-small text-muted-foreground transition-colors duration-[120ms] hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground",
        extra,
      )}
    >
      {l.label}
    </Link>
  );
  return (
    <header className="no-print sticky top-0 z-40 border-b bg-card">
      <Container className="flex h-16 items-center gap-3 lg:gap-6">
        <Link href="/" aria-label="KOBAEC home" className="mr-auto shrink-0">
          {logo}
        </Link>
        <nav aria-label="Main" className="hidden gap-6 lg:flex">
          {links.map((l) => item(l))}
        </nav>
        <Link
          href={authLink.href}
          className="hidden text-small text-muted-foreground transition-colors duration-[120ms] hover:text-foreground lg:inline"
        >
          {authLink.label}
        </Link>
        <Link href="/verify" className={buttonClass()}>
          Verify
        </Link>
        <Button
          variant="ghost"
          className="lg:hidden"
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          Menu
        </Button>
      </Container>
      <dialog
        ref={menu}
        aria-label="Menu"
        onClick={(e) => {
          if (e.target === menu.current) close();
        }}
        className="m-0 ml-auto h-dvh max-h-dvh w-72 max-w-full bg-card p-4 text-foreground open:animate-kb-enter"
      >
        <div className="flex justify-end">
          <Button variant="ghost" onClick={close}>
            Close
          </Button>
        </div>
        <nav aria-label="Mobile" className="mt-2 grid">
          {[...links, authLink, { href: "/apply", label: "Apply for membership" }].map((l) =>
            item(l, "border-b py-3 text-body"),
          )}
        </nav>
      </dialog>
    </header>
  );
}
