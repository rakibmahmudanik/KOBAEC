import type { Metadata } from "next";
import Link from "next/link";
import { Search, Building2, FileCheck2, ScrollText, Megaphone, Users } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Search" };
export const dynamic = "force-dynamic";

/**
 * Cross-module search for the back office.
 *
 * Each result set is gated on the caller's permissions at query time rather
 * than filtered afterwards — an admin without complaints access never has that
 * data loaded into the response at all.
 */
export default async function AdminSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requireStaff();
  const { q } = await searchParams;
  const query = q?.trim();

  if (!query || query.length < 2) {
    return (
      <>
        <PageHeader
          title="Search"
          breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Search" }]}
        />
        <EmptyState
          icon={Search}
          title="Enter a search term"
          description="Search across member agencies, applications, policies, announcements and users. Press ⌘K from anywhere."
        />
      </>
    );
  }

  const contains = { contains: query, mode: "insensitive" as const };

  const [agencies, applications, policies, announcements, users] = await Promise.all([
    user.permissions.has("members.view")
      ? prisma.agency.findMany({
          where: {
            deletedAt: null,
            OR: [{ name: contains }, { membershipId: contains }, { ownerName: contains }, { email: contains }],
          },
          take: 8,
          select: { id: true, name: true, membershipId: true, city: true, status: true },
        })
      : [],
    user.permissions.has("applications.view")
      ? prisma.membershipApplication.findMany({
          where: {
            deletedAt: null,
            OR: [{ agencyName: contains }, { referenceNumber: contains }, { email: contains }],
          },
          take: 8,
          select: { id: true, agencyName: true, referenceNumber: true, status: true },
        })
      : [],
    user.permissions.has("policies.view")
      ? prisma.policy.findMany({
          where: { deletedAt: null, OR: [{ title: contains }, { summary: contains }] },
          take: 8,
          select: { id: true, slug: true, title: true, category: true },
        })
      : [],
    user.permissions.has("announcements.view")
      ? prisma.announcement.findMany({
          where: { deletedAt: null, OR: [{ title: contains }, { summary: contains }] },
          take: 8,
          select: { id: true, slug: true, title: true, priority: true },
        })
      : [],
    user.permissions.has("users.view")
      ? prisma.user.findMany({
          where: { deletedAt: null, OR: [{ name: contains }, { email: contains }] },
          take: 8,
          select: { id: true, name: true, email: true, systemRole: true },
        })
      : [],
  ]);

  const totalResults =
    agencies.length + applications.length + policies.length + announcements.length + users.length;

  return (
    <>
      <PageHeader
        title={`Search results for “${query}”`}
        description={`${totalResults} ${totalResults === 1 ? "result" : "results"} across the modules you can access.`}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Search" }]}
      />

      {totalResults === 0 ? (
        <EmptyState
          icon={Search}
          title="No results"
          description="Try a membership ID, agency name, reference number or email address."
        />
      ) : (
        <div className="space-y-8">
          <Group icon={Building2} title="Member agencies" count={agencies.length}>
            {agencies.map((a) => (
              <ResultRow
                key={a.id}
                href={`/admin/members/${a.id}`}
                title={a.name}
                subtitle={`${a.membershipId ?? "No ID"} · ${a.city}`}
                badge={<StatusBadge status={a.status} />}
              />
            ))}
          </Group>

          <Group icon={FileCheck2} title="Applications" count={applications.length}>
            {applications.map((a) => (
              <ResultRow
                key={a.id}
                href={`/admin/applications/${a.id}`}
                title={a.agencyName}
                subtitle={a.referenceNumber}
                badge={<StatusBadge status={a.status} />}
              />
            ))}
          </Group>

          <Group icon={ScrollText} title="Policies" count={policies.length}>
            {policies.map((p) => (
              <ResultRow
                key={p.id}
                href={`/admin/policies/${p.slug}`}
                title={p.title}
                subtitle={humanizeEnum(p.category)}
              />
            ))}
          </Group>

          <Group icon={Megaphone} title="Announcements" count={announcements.length}>
            {announcements.map((a) => (
              <ResultRow
                key={a.id}
                href={`/admin/announcements/${a.slug}`}
                title={a.title}
                badge={<StatusBadge status={a.priority} />}
              />
            ))}
          </Group>

          <Group icon={Users} title="Users" count={users.length}>
            {users.map((u) => (
              <ResultRow
                key={u.id}
                href="/admin/users"
                title={u.name}
                subtitle={`${u.email} · ${humanizeEnum(u.systemRole)}`}
              />
            ))}
          </Group>
        </div>
      )}
    </>
  );
}

function Group({
  icon: Icon,
  title,
  count,
  children,
}: {
  icon: React.ElementType;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;

  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
        {title} ({count})
      </h2>
      <Card>
        <CardContent className="p-2">
          <ul className="divide-y divide-border">{children}</ul>
        </CardContent>
      </Card>
    </section>
  );
}

function ResultRow({
  href,
  title,
  subtitle,
  badge,
}: {
  href: string;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-accent"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{title}</span>
          {subtitle && (
            <span className="mt-0.5 block text-xs text-muted-foreground">{subtitle}</span>
          )}
        </span>
        {badge}
      </Link>
    </li>
  );
}
