import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe slice of the Auth.js config. Imported by `middleware.ts`, which
 * runs on the edge runtime and therefore must not pull in Prisma or bcrypt.
 * The full config (providers, adapter) lives in `src/auth.ts`.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
    verifyRequest: "/verify-email",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8, // 8 hours
    updateAge: 60 * 30,
  },
  trustHost: true,
  providers: [], // populated in src/auth.ts
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = Boolean(auth?.user);
      const path = request.nextUrl.pathname;
      const isProtected =
        path.startsWith("/portal") || path.startsWith("/admin");
      if (isProtected) return isLoggedIn;
      return true;
    },
  },
} satisfies NextAuthConfig;
