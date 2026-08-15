import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck, MailX, Mail } from "lucide-react";

import { verifyEmailToken } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";

export const metadata: Metadata = {
  title: "Verify email",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  // No token: the user landed here after registering, before opening the email.
  if (!token) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Mail className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We have sent a verification link to your email address. Open it to activate your
          KOBAEC account. The link expires in 24 hours.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  const result = await verifyEmailToken(token);

  return (
    <div className="text-center">
      <span
        className={
          result.ok
            ? "mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            : "mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400"
        }
      >
        {result.ok ? (
          <MailCheck className="size-6" aria-hidden="true" />
        ) : (
          <MailX className="size-6" aria-hidden="true" />
        )}
      </span>

      <h1 className="text-2xl font-semibold tracking-tight">
        {result.ok ? "Email verified" : "Verification failed"}
      </h1>

      <Alert variant={result.ok ? "success" : "destructive"} className="mt-5 text-left">
        {result.message}
      </Alert>

      <Button asChild className="mt-6">
        <Link href={result.ok ? "/login?verified=1" : "/forgot-password"}>
          {result.ok ? "Sign in" : "Request a new link"}
        </Link>
      </Button>
    </div>
  );
}
