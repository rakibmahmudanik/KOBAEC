import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/lib/session";
import { markAllNotificationsRead } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  // Same-origin check — this is a state-changing POST reachable from a form.
  const origin = request.headers.get("origin");
  const allowed = (process.env.ALLOWED_ORIGINS ?? "http://localhost:3000").split(",");
  if (origin && !allowed.includes(origin)) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  const count = await markAllNotificationsRead(user.id);

  const referer = request.headers.get("referer");
  if (referer) return NextResponse.redirect(referer);

  return NextResponse.json({ ok: true, count });
}
