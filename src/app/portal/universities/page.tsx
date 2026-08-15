import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { listUniversities, universityFilterOptions } from "@/actions/universities";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { UniversityCard } from "@/components/shared/university-card";

export const metadata: Metadata = { title: "Universities" };
export const dynamic = "force-dynamic";

export default async function PortalUniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    city?: string;
    partnerStatus?: string;
    level?: string;
  }>;
}) {
  await requireAuth();
  const params = await searchParams;

  const [universities, { cities }] = await Promise.all([
    listUniversities(params),
    universityFilterOptions(),
  ]);

  const blacklisted = universities.filter((u) => u.partnerStatus === "BLACKLISTED");

  return (
    <>
      <PageHeader
        title="University information centre"
        description="Korean institutions, their programmes, entry requirements and application procedure. Maintained by the KOBAEC secretariat."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Universities" }]}
      />

      {blacklisted.length > 0 && (
        <Alert
          variant="destructive"
          className="mb-6"
          title={`${blacklisted.length} ${blacklisted.length === 1 ? "institution is" : "institutions are"} blacklisted`}
        >
          KOBAEC has recorded serious concerns about{" "}
          {blacklisted.map((u) => u.name).join(", ")}. Placing a student with a blacklisted
          institution may itself be a breach of the Code of Conduct — contact the
          secretariat before proceeding.
        </Alert>
      )}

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
            { value: "KLP", label: "Korean Language Programme" },
            { value: "EAP", label: "English-taught (EAP)" },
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
          description="The secretariat maintains this database. If an institution is missing, message KOBAEC and it will be added."
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {universities.length}{" "}
            {universities.length === 1 ? "institution" : "institutions"}
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {universities.map((university) => (
              <UniversityCard
                key={university.id}
                university={university}
                basePath="/portal/universities"
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}
