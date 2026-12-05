import type { Metadata } from "next";
import Link from "next/link";

import { LoginForm } from "@/app/(auth)/login/login-form";
import { Alert } from "@/components/ui/misc";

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
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Access the KOBAEC member portal or administration area.
      </p>

      {params.reset === "success" && (
        <Alert variant="success" className="mt-5" title="Password updated">
          Sign in with your new password.
        </Alert>
      )}

      {params.verified === "1" && (
        <Alert variant="success" className="mt-5" title="Email verified">
          Your account is active. Sign in to continue.
        </Alert>
      )}

      <div className="mt-6">
        <LoginForm callbackUrl={params.callbackUrl} />
      </div>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Not a member yet?{" "}
        <Link href="/apply" className="font-medium text-primary hover:underline">
          Apply for membership
        </Link>
      </p>
    </div>
  );
}
