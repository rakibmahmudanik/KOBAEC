import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";

import { getCurrentUser } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Access denied",
  robots: { index: false, follow: false },
};

export default async function UnauthorizedPage() {
  const user = await getCurrentUser();
  const home = user && isStaffRole(user.systemRole) ? "/admin" : "/portal";

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="max-w-md">
        <CardContent className="p-8 text-center">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <ShieldX className="size-6" aria-hidden="true" />
          </span>

          <h1 className="text-xl font-semibold">Access denied</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account does not hold the permission required for that page. If you
            believe this is wrong, ask a KOBAEC administrator to review your role.
          </p>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild variant="outline">
              <Link href="/">Public website</Link>
            </Button>
            <Button asChild>
              <Link href={user ? home : "/login"}>
                {user ? "Back to dashboard" : "Sign in"}
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
