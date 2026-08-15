import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { VisaArticleForm } from "@/app/admin/visa/article-form";

export const metadata: Metadata = { title: "New visa article" };

export default async function NewVisaArticlePage() {
  await requirePermission("visa.manage");

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/visa"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Visa knowledge centre
      </Link>

      <PageHeader
        title="New visa article"
        description="Members quote this material to students. State dates, amounts and document names exactly."
      />

      <VisaArticleForm />
    </div>
  );
}
