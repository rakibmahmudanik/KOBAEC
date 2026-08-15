import type { Metadata } from "next";

import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { NewPolicyForm } from "@/app/admin/policies/new/new-policy-form";

export const metadata: Metadata = { title: "New policy" };

export default async function NewPolicyPage() {
  await requirePermission("policies.create");

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="New policy"
        description="Create the policy record first. You then publish its content as version 1.0 — keeping 'a policy exists' and 'this text is in force' as separate acts."
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Policies", href: "/admin/policies" },
          { label: "New" },
        ]}
      />

      <NewPolicyForm />
    </div>
  );
}
