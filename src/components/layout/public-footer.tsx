import Link from "next/link";
import { Mail, Phone, MapPin } from "lucide-react";

import { KobaecWordmark } from "@/components/layout/brand";
import { getOrgProfile } from "@/lib/settings";

const FOOTER_LINKS = [
  {
    title: "Organisation",
    links: [
      { label: "About KOBAEC", href: "/about" },
      { label: "Mission & vision", href: "/about#mission" },
      { label: "Executive committee", href: "/executive-committee" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Members",
    links: [
      { label: "Member directory", href: "/members" },
      { label: "Verify a member", href: "/verify" },
      { label: "Apply for membership", href: "/apply" },
      { label: "Member login", href: "/login" },
    ],
  },
  {
    title: "Standards",
    links: [
      { label: "Policies & regulations", href: "/policies" },
      { label: "Code of conduct", href: "/policies/code-of-conduct" },
      { label: "News & notices", href: "/news" },
      { label: "Report a concern", href: "/contact?subject=complaint" },
    ],
  },
];

export async function PublicFooter() {
  const org = await getOrgProfile();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <KobaecWordmark showTagline />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              KOBAEC is the association of Bangladeshi education consultancy agencies
              working on Korean university admission, application processing and visa
              services. Members operate under published standards and are subject to a
              formal complaints and disciplinary process.
            </p>

            <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {org.address}
              </li>
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <a href={`mailto:${org.email}`} className="hover:text-foreground">
                  {org.email}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <a href={`tel:${org.phone}`} className="hover:text-foreground">
                  {org.phone}
                </a>
              </li>
            </ul>
          </div>

          {FOOTER_LINKS.map((group) => (
            <div key={group.title}>
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-foreground">
                {group.title}
              </p>
              <ul className="space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {org.fullName}. All rights reserved.
          </p>
          <p>
            Membership status shown on this site is authoritative as of the moment of
            display. Always verify before transacting.
          </p>
        </div>
      </div>
    </footer>
  );
}
