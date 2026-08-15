"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";

import { signIn } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { sendEmail, emailTemplates } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/session";
import {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  fieldErrors,
} from "@/lib/validations";

export type AuthState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  /** Signals the form to reveal the authenticator-code field. */
  needsTwoFactor?: boolean;
};

/** Login error codes thrown in `src/auth.ts`, mapped to user-facing copy. */
const ERROR_COPY: Record<string, string> = {
  INVALID_CREDENTIALS: "Email or password is incorrect.",
  INVALID_INPUT: "Check the email and password fields.",
  RATE_LIMITED:
    "Too many sign-in attempts. Wait 15 minutes before trying again, or reset your password.",
  ACCOUNT_SUSPENDED:
    "This account is suspended. Contact the KOBAEC secretariat.",
  ACCOUNT_DISABLED: "This account has been disabled.",
  EMAIL_NOT_VERIFIED:
    "Verify your email address before signing in. Check your inbox for the verification link.",
  INVALID_2FA: "That authentication code is not valid. Try again.",
};

export async function loginAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const { ipAddress, userAgent } = await getRequestMeta();
  const callbackUrl = (formData.get("callbackUrl") as string) || undefined;

  try {
    await signIn("credentials", {
      ...parsed.data,
      ipAddress: ipAddress ?? undefined,
      userAgent: userAgent ?? undefined,
      redirectTo: callbackUrl || "/portal",
    });
    return { ok: true };
  } catch (error) {
    // NEXT_REDIRECT is how a successful sign-in leaves this function.
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      String(error.digest).startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }

    if (error instanceof AuthError) {
      const code = extractCode(error);

      if (code === "TWO_FACTOR_REQUIRED") {
        return {
          ok: false,
          needsTwoFactor: true,
          message: "Enter the 6-digit code from your authenticator app.",
        };
      }

      // An unrecognised cause is an infrastructure fault, not a bad password.
      // Saying "incorrect password" there sends everyone hunting the wrong
      // problem, so it is logged and reported honestly instead.
      if (code === "UNKNOWN") {
        console.error("[auth] unrecognised sign-in failure", {
          name: error.name,
          type: (error as { type?: string }).type,
          message: error.message,
          cause: (error.cause as { err?: Error })?.err?.message,
        });
        return {
          ok: false,
          message:
            "Sign-in is temporarily unavailable — this is a server problem, not your password. Try again shortly.",
        };
      }

      return {
        ok: false,
        needsTwoFactor: code === "INVALID_2FA",
        message: ERROR_COPY[code] ?? "Sign-in failed. Try again.",
      };
    }

    console.error("[auth] unexpected login failure", error);
    return { ok: false, message: "Something went wrong. Try again shortly." };
  }
}

/**
 * Auth.js wraps the thrown LoginError; dig the original code back out.
 * Returns "UNKNOWN" when the cause is not one of ours — a missing AUTH_SECRET
 * or a dead database surfaces here, and must not be reported as a bad password.
 */
function extractCode(error: AuthError): string {
  const cause = error.cause as { err?: Error } | undefined;
  const message = `${cause?.err?.message ?? ""} ${error.message ?? ""}`;
  const match = Object.keys(ERROR_COPY)
    .concat("TWO_FACTOR_REQUIRED")
    .find((code) => message.includes(code));
  return match ?? "UNKNOWN";
}

export async function requestPasswordReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = forgotPasswordSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const { ipAddress } = await getRequestMeta();
  const limit = await checkRateLimit(`reset:${ipAddress ?? parsed.data.email}`, {
    max: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return { ok: false, message: "Too many reset requests. Try again in an hour." };
  }

  const user = await prisma.user.findFirst({
    where: { email: parsed.data.email, deletedAt: null },
    select: { id: true, name: true, email: true, status: true },
  });

  // Always report success — revealing which emails exist would leak the
  // membership roster to anyone with a form.
  if (user && user.status !== "DISABLED") {
    const token = randomBytes(32).toString("hex");

    await prisma.verificationToken.create({
      data: {
        identifier: user.email,
        token,
        purpose: "PASSWORD_RESET",
        expires: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const template = emailTemplates.passwordReset(user.name, token);
    void sendEmail({ to: user.email, subject: template.subject, html: template.html });
  }

  return {
    ok: true,
    message:
      "If an account exists for that email address, a password reset link is on its way.",
  };
}

export async function resetPassword(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = resetPasswordSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const record = await prisma.verificationToken.findUnique({
    where: { token: parsed.data.token },
  });

  if (!record || record.purpose !== "PASSWORD_RESET" || record.expires < new Date()) {
    return {
      ok: false,
      message: "This reset link is invalid or has expired. Request a new one.",
    };
  }

  const user = await prisma.user.findFirst({
    where: { email: record.identifier, deletedAt: null },
    select: { id: true },
  });
  if (!user) {
    return { ok: false, message: "This reset link is no longer valid." };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(parsed.data.password) },
    }),
    prisma.verificationToken.delete({ where: { token: parsed.data.token } }),
    // Any other outstanding reset links for this account are now void.
    prisma.verificationToken.deleteMany({
      where: { identifier: record.identifier, purpose: "PASSWORD_RESET" },
    }),
    prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "PASSWORD_CHANGE",
        entityType: "User",
        entityId: user.id,
        description: "Password reset completed via emailed link",
      },
    }),
  ]);

  redirect("/login?reset=success");
}

export async function verifyEmailToken(token: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const record = await prisma.verificationToken.findUnique({ where: { token } });

  if (!record || record.purpose !== "EMAIL_VERIFICATION" || record.expires < new Date()) {
    return { ok: false, message: "This verification link is invalid or has expired." };
  }

  const user = await prisma.user.findFirst({
    where: { email: record.identifier, deletedAt: null },
    select: { id: true, status: true },
  });
  if (!user) {
    return { ok: false, message: "No account matches this verification link." };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: new Date(),
        status: user.status === "PENDING_VERIFICATION" ? "ACTIVE" : user.status,
      },
    }),
    prisma.verificationToken.delete({ where: { token } }),
  ]);

  return { ok: true, message: "Email verified. You can now sign in." };
}
