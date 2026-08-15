import NextAuth from "next-auth";
import { NextResponse } from "next/server";

import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * Edge middleware performs the coarse authenticated/unauthenticated split
 * only. Role and permission enforcement happens in server components and
 * server actions via `src/lib/session.ts`, where the database is reachable —
 * never trust the JWT alone for authorisation decisions.
 */
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = Boolean(req.auth?.user);

  const isProtected =
    pathname.startsWith("/portal") || pathname.startsWith("/admin");

  if (isProtected && !isLoggedIn) {
    const url = new URL("/login", req.nextUrl.origin);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  // Signed-in users have no business on the auth screens.
  const isAuthPage = ["/login", "/register"].includes(pathname);
  if (isAuthPage && isLoggedIn) {
    const role = req.auth?.user?.systemRole;
    const home =
      role && ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"].includes(role)
        ? "/admin"
        : "/portal";
    return NextResponse.redirect(new URL(home, req.nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // Everything except static assets, image optimisation and file downloads.
    "/((?!api/auth|api/files|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
