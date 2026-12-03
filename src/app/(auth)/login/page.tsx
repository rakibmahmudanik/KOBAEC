import type { Metadata } from "next";
import Link from "next/link";

import { LoginForm } from "@/app/(auth)/login/login-form";
import { Notice } from "@/components/kit";

export const metadata: Metadata = {
  title: "Member login",
  description: "Sign in to the KOBAEC member portal.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; reset?: string; verified?: string }>;
}) {
  const params = await searchParams;

  return (
    <div>
      <h1 className="text-h1 text-ink">Sign in</h1>
      <p className="mt-1.5 text-small text-ink-muted">
        Access the KOBAEC member portal or secretariat administration area.
      </p>

      {params.reset === "success" && (
        <div className="mt-5">
          <Notice tone="success" title="Password updated">
            Sign in with your new password.
          </Notice>
        </div>
      )}

      {params.verified === "1" && (
        <div className="mt-5">
          <Notice tone="success" title="Email verified">
            Your account is active. Sign in to continue.
          </Notice>
        </div>
      )}

      <div className="mt-6">
        <LoginForm callbackUrl={params.callbackUrl} />
      </div>

      <p className="mt-6 border-t border-border pt-4 text-center text-small text-ink-muted">
        Not a member yet?{" "}
        <Link
          href="/apply"
          className="font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          Apply for membership
        </Link>
      </p>
    </div>
  );
}
