import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { UniversityForm } from "@/app/admin/universities/university-form";

export const metadata: Metadata = { title: "Add a university" };

export default async function NewUniversityPage() {
  await requirePermission("universities.manage");

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/universities"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        University database
      </Link>

      <PageHeader
        title="Add a university"
        description="Everything except the internal notes becomes visible to member agencies as soon as it is saved."
      />

      <UniversityForm />
    </div>
  );
}
