import Link from "next/link";
import { Container } from "./layout";
import type { NavLink } from "./site-header";

export function SiteFooter({ about, columns, contact }: { about: string; columns: { title: string; links: NavLink[] }[]; contact: string[] }) {
  return (
    <footer className="no-print bg-sidebar text-sidebar-foreground">
      <Container className="grid gap-10 py-12 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="text-small">
          <p className="max-w-sm">{about}</p>
          <ul className="mt-4 text-sidebar-muted">{contact.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="mb-3 text-small font-semibold">{col.title}</p>
            <ul className="grid gap-2 text-small">{col.links.map((l) => <li key={l.href}><Link href={l.href} className="text-sidebar-muted hover:text-sidebar-foreground">{l.label}</Link></li>)}</ul>
          </nav>
        ))}
      </Container>
      <Container className="border-t border-sidebar-border py-5 text-caption text-sidebar-muted">
        Membership status shown on this site is authoritative as of the moment of display. Always verify before transacting.
      </Container>
    </footer>
  );
}
