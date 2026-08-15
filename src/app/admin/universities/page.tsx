import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Plus, ShieldAlert } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { listUniversities, universityFilterOptions } from "@/actions/universities";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatsCard } from "@/components/shared/stats-card";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { UniversityCard } from "@/components/shared/university-card";

export const metadata: Metadata = { title: "University database" };
export const dynamic = "force-dynamic";

export default async function AdminUniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    city?: string;
    partnerStatus?: string;
    level?: string;
  }>;
}) {
  const user = await requirePermission("universities.view");
  const params = await searchParams;

  const [universities, { cities }, all] = await Promise.all([
    listUniversities(params),
    universityFilterOptions(),
    listUniversities({}),
  ]);

  const partners = all.filter((u) => u.partnerStatus === "OFFICIAL_PARTNER");
  const blacklisted = all.filter((u) => u.partnerStatus === "BLACKLISTED");
  const programmes = all.reduce((sum, u) => sum + u._count.programs, 0);

  return (
    <>
      <PageHeader
        title="University database"
        description="Korean institutions, programmes and entry requirements. Members see everything here except the internal notes."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Universities" }]}
        actions={
          user.permissions.has("universities.manage") ? (
            <Button asChild>
              <Link href="/admin/universities/new">
                <Plus className="size-4" />
                Add a university
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard label="Institutions" value={all.length} icon={GraduationCap} />
        <StatsCard
          label="Official partners"
          value={partners.length}
          icon={GraduationCap}
          tone="success"
        />
        <StatsCard label="Programmes" value={programmes} icon={GraduationCap} />
        <StatsCard
          label="Blacklisted"
          value={blacklisted.length}
          icon={ShieldAlert}
          tone={blacklisted.length > 0 ? "danger" : "default"}
        />
      </div>

      <Alert variant="info" className="mb-6" title="Internal notes are admin-only">
        The internal notes field on each record is excluded from the member query
        entirely — candid assessments of an institution never reach the portal.
      </Alert>

      <FilterBar>
        <SearchInput
          placeholder="Search by name, Korean name or city…"
          className="w-full sm:max-w-sm"
        />
        <FilterSelect
          paramName="city"
          label="City"
          allLabel="All cities"
          options={cities.map((city) => ({ value: city, label: city }))}
        />
        <FilterSelect
          paramName="level"
          label="Programme level"
          allLabel="All levels"
          options={[
            { value: "KLP", label: "KLP" },
            { value: "EAP", label: "EAP" },
            { value: "BACHELOR", label: "Bachelor" },
            { value: "MASTERS", label: "Master's" },
            { value: "PHD", label: "PhD" },
          ]}
        />
        <FilterSelect
          paramName="partnerStatus"
          label="Partner status"
          allLabel="All statuses"
          options={[
            { value: "OFFICIAL_PARTNER", label: "Official partner" },
            { value: "APPLIED_THROUGH_AGENCY", label: "Applied through agency" },
            { value: "NOT_PARTNER", label: "Not a partner" },
            { value: "BLACKLISTED", label: "Blacklisted" },
          ]}
        />
      </FilterBar>

      {universities.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No universities match those filters"
          description="Add an institution to make it available to member agencies."
          action={
            user.permissions.has("universities.manage") ? (
              <Button asChild size="sm">
                <Link href="/admin/universities/new">Add a university</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {universities.map((university) => (
            <UniversityCard
              key={university.id}
              university={university}
              basePath="/admin/universities"
            />
          ))}
        </div>
      )}
    </>
  );
}
