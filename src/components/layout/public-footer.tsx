import { SiteFooter, type NavLink } from "@/components/kit";
import { getOrgProfile } from "@/lib/settings";
import { prisma } from "@/lib/prisma";

export async function PublicFooter() {
  const [org, publishedPolicies, activeExecutives] = await Promise.all([
    getOrgProfile(),
    prisma.policy.findMany({
      where: {
        deletedAt: null,
        isPublic: true,
        versions: { some: { status: "PUBLISHED" } },
      },
      orderBy: [{ displayOrder: "asc" }, { title: "asc" }],
      take: 3,
      select: { slug: true, title: true },
    }),
    prisma.executivePosition.count({
      where: { isActive: true, deletedAt: null },
    }),
  ]);

  const organisationLinks: NavLink[] = [
    { label: "About KOBAEC", href: "/about" },
    { label: "Mission & vision", href: "/about#mission" },
    ...(activeExecutives > 0
      ? [{ label: "Executive committee", href: "/executive-committee" }]
      : []),
    { label: "Contact", href: "/contact" },
  ];

  const memberLinks: NavLink[] = [
    { label: "Member directory", href: "/members" },
    { label: "Verify a member", href: "/verify" },
    { label: "Apply for membership", href: "/apply" },
    { label: "Member login", href: "/login" },
  ];

  const standardLinks: NavLink[] = [
    { label: "Policies & regulations", href: "/policies" },
    ...publishedPolicies.map((p) => ({
      label: p.title,
      href: `/policies/${p.slug}`,
    })),
    { label: "News & notices", href: "/news" },
    { label: "Report a concern", href: "/contact?subject=complaint" },
  ];

  return (
    <SiteFooter
      about={`${org.fullName} — the association of Bangladeshi education consultancy agencies working on study in Korea.`}
      contact={[org.address, org.email, org.phone].filter(Boolean)}
      columns={[
        { title: "Organisation", links: organisationLinks },
        { title: "Members", links: memberLinks },
        { title: "Standards", links: standardLinks },
      ]}
    />
  );
}
