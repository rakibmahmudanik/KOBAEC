import { SiteHeader, type NavLink } from "@/components/kit";
import { KobaecWordmark } from "@/components/layout/brand";

const HEADER_LINKS: NavLink[] = [
  { label: "Members", href: "/members" },
  { label: "Policies", href: "/policies" },
  { label: "News", href: "/news" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function PublicHeader({
  session,
}: {
  session: { name: string; dashboardHref: string } | null;
}) {
  return (
    <SiteHeader
      logo={<KobaecWordmark />}
      links={HEADER_LINKS}
      authLink={
        session
          ? { href: session.dashboardHref, label: "Dashboard" }
          : { href: "/login", label: "Member login" }
      }
    />
  );
}
