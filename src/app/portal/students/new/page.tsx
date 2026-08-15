import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { isStudentRegistrationEnabled } from "@/actions/students";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/misc";
import { StudentForm } from "@/app/portal/students/new/student-form";

export const metadata: Metadata = { title: "Register a student" };
export const dynamic = "force-dynamic";

export default async function NewStudentPage() {
  await requireAuth();

  if (!(await isStudentRegistrationEnabled())) redirect("/portal/students");

  const universities = await prisma.university.findMany({
    where: { deletedAt: null, partnerStatus: { not: "BLACKLISTED" } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, city: true },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/portal/students"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Student registrations
      </Link>

      <PageHeader
        title="Register a student"
        description="Creates a dated record that your agency represents this student. Passport number is the identity key."
      />

      <Alert variant="info" className="mb-6" title="Why the passport number">
        <p>
          It is the one identifier that does not change between a student&apos;s documents,
          so it is what KOBAEC matches on to detect two agencies working the same case.
        </p>
        <p className="mt-1.5">
          If the passport is already registered, you will be told that a prior registration
          exists — but <strong>not which agency holds it</strong>. Member client lists are
          confidential. Contact the secretariat and they will mediate.
        </p>
      </Alert>

      <StudentForm universities={universities} />
    </div>
  );
}
