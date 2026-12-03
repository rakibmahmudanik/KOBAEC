import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MailCheck, MailX } from "lucide-react";

import { verifyEmailToken } from "@/actions/auth";
import { Notice, buttonClass } from "@/components/kit";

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

  if (!token) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
          <Mail className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-h1 text-ink">Check your email</h1>
        <p className="mt-2 text-small text-ink-muted">
          We have sent a verification link to your email address. Open it to activate your
          KOBAEC account. The link expires in 24 hours.
        </p>
        <div className="mt-6">
          <Link href="/login" className={buttonClass({ variant: "secondary" })}>
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  const result = await verifyEmailToken(token);

  return (
    <div className="text-center">
      <span
        className={
          result.ok
            ? "mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-success-soft text-success-ink"
            : "mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger-ink"
        }
      >
        {result.ok ? (
          <MailCheck className="size-6" aria-hidden="true" />
        ) : (
          <MailX className="size-6" aria-hidden="true" />
        )}
      </span>

      <h1 className="text-h1 text-ink">
        {result.ok ? "Email verified" : "Verification failed"}
      </h1>

      <div className="mt-5 text-left">
        <Notice
          tone={result.ok ? "success" : "danger"}
          title={result.ok ? "Confirmed" : "Unable to verify"}
        >
          {result.message}
        </Notice>
      </div>

      <div className="mt-6">
        <Link
          href={result.ok ? "/login?verified=1" : "/forgot-password"}
          className={buttonClass({ variant: "primary" })}
        >
          {result.ok ? "Sign in" : "Request a new link"}
        </Link>
      </div>
    </div>
  );
}
