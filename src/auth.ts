import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { z } from "zod";
import type { SystemRole } from "@prisma/client";

import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { verifyTotp, consumeBackupCode } from "@/lib/totp";
import { checkRateLimit } from "@/lib/rate-limit";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      systemRole: SystemRole;
      agencyId: string | null;
      twoFactorEnabled: boolean;
    } & DefaultSession["user"];
  }
}

/** Thrown with a machine-readable code the login form branches on. */
export class LoginError extends Error {
  constructor(public code: string) {
    super(code);
    this.name = "LoginError";
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totp: z.string().optional(),
  backupCode: z.string().optional(),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
});

async function recordLogin(
  userId: string,
  successful: boolean,
  meta: { ipAddress?: string; userAgent?: string; failReason?: string },
) {
  await prisma.loginHistory.create({
    data: {
      userId,
      successful,
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent ?? null,
      failReason: meta.failReason ?? null,
    },
  });
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
        totp: {},
        backupCode: {},
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) throw new LoginError("INVALID_INPUT");

        const { email, password, totp, backupCode, ipAddress, userAgent } =
          parsed.data;

        // Throttle by email to blunt credential-stuffing.
        const limit = await checkRateLimit(`login:${email.toLowerCase()}`, {
          max: 8,
          windowMs: 15 * 60 * 1000,
        });
        if (!limit.allowed) throw new LoginError("RATE_LIMITED");

        const user = await prisma.user.findFirst({
          where: { email: email.toLowerCase(), deletedAt: null },
        });

        // Same error for unknown email and wrong password — no user enumeration.
        if (!user?.passwordHash) throw new LoginError("INVALID_CREDENTIALS");

        const passwordOk = await verifyPassword(password, user.passwordHash);
        if (!passwordOk) {
          await recordLogin(user.id, false, {
            ipAddress,
            userAgent,
            failReason: "BAD_PASSWORD",
          });
          throw new LoginError("INVALID_CREDENTIALS");
        }

        if (user.status === "SUSPENDED") throw new LoginError("ACCOUNT_SUSPENDED");
        if (user.status === "DISABLED") throw new LoginError("ACCOUNT_DISABLED");
        if (user.status === "PENDING_VERIFICATION" || !user.emailVerified) {
          throw new LoginError("EMAIL_NOT_VERIFIED");
        }

        if (user.twoFactorEnabled) {
          if (backupCode) {
            const remaining = consumeBackupCode(backupCode, user.backupCodes);
            if (!remaining) {
              await recordLogin(user.id, false, {
                ipAddress,
                userAgent,
                failReason: "BAD_BACKUP_CODE",
              });
              throw new LoginError("INVALID_2FA");
            }
            await prisma.user.update({
              where: { id: user.id },
              data: { backupCodes: remaining },
            });
          } else if (totp) {
            if (!user.twoFactorSecret || !verifyTotp(totp, user.twoFactorSecret)) {
              await recordLogin(user.id, false, {
                ipAddress,
                userAgent,
                failReason: "BAD_TOTP",
              });
              throw new LoginError("INVALID_2FA");
            }
          } else {
            // Password was correct; the form now prompts for the code.
            throw new LoginError("TWO_FACTOR_REQUIRED");
          }
        }

        await Promise.all([
          prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
          }),
          recordLogin(user.id, true, { ipAddress, userAgent }),
          prisma.auditLog.create({
            data: {
              userId: user.id,
              action: "LOGIN",
              entityType: "User",
              entityId: user.id,
              entityLabel: user.name,
              description: `${user.name} signed in`,
              ipAddress: ipAddress ?? null,
              userAgent: userAgent ?? null,
            },
          }),
        ]);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.avatarUrl,
          systemRole: user.systemRole,
          agencyId: user.agencyId,
          twoFactorEnabled: user.twoFactorEnabled,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id as string;
        token.systemRole = (user as { systemRole: SystemRole }).systemRole;
        token.agencyId = (user as { agencyId: string | null }).agencyId;
        token.twoFactorEnabled = (
          user as { twoFactorEnabled: boolean }
        ).twoFactorEnabled;
      }

      // Re-read role/agency only on explicit session update — protected pages
      // and actions already check live user status and role via getCurrentUser().
      if (trigger === "update" && token.id) {
        const fresh = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: {
            systemRole: true,
            agencyId: true,
            status: true,
            twoFactorEnabled: true,
            deletedAt: true,
          },
        });
        if (!fresh || fresh.deletedAt || fresh.status !== "ACTIVE") {
          return null; // invalidates the session
        }
        token.systemRole = fresh.systemRole;
        token.agencyId = fresh.agencyId;
        token.twoFactorEnabled = fresh.twoFactorEnabled;
      }

      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.systemRole = token.systemRole as SystemRole;
        session.user.agencyId = (token.agencyId as string | null) ?? null;
        session.user.twoFactorEnabled = Boolean(token.twoFactorEnabled);
      }
      return session;
    },
  },
});
