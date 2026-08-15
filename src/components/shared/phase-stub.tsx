import Link from "next/link";
import { Construction, ArrowRight } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";

/**
 * Placeholder for a module whose schema, permissions and navigation exist but
 * whose UI ships in a later phase.
 *
 * This is deliberately honest rather than a fake screen: it states what the
 * module will do, which phase it belongs to, and what already works today, so
 * nobody mistakes a mock for a delivered feature.
 */
export function PhaseStub({
  title,
  phase,
  description,
  capabilities,
  breadcrumbs,
  readyNow,
}: {
  title: string;
  phase: 2 | 3 | 4;
  description: string;
  capabilities: string[];
  breadcrumbs?: { label: string; href?: string }[];
  readyNow?: { label: string; href: string };
}) {
  return (
    <>
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        actions={<Badge variant="secondary">Phase {phase}</Badge>}
      />

      <Card className="border-dashed">
        <CardContent className="p-8">
          <div className="flex flex-col items-start gap-5 sm:flex-row">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Construction className="size-5" aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Scheduled for phase {phase}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                The database schema, permission keys and navigation for this module are
                already in place. The interface below is what it will provide.
              </p>

              <ul className="mt-5 space-y-2">
                {capabilities.map((capability) => (
                  <li key={capability} className="flex gap-2.5 text-sm">
                    <span
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground"
                      aria-hidden="true"
                    />
                    {capability}
                  </li>
                ))}
              </ul>

              {readyNow && (
                <Button asChild variant="outline" size="sm" className="mt-6">
                  <Link href={readyNow.href}>
                    {readyNow.label}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
