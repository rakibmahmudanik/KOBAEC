import { NextResponse, type NextRequest } from "next/server";

import { sendRenewalReminders, expireLapsedMemberships } from "@/actions/renewal";
import { expireServedSanctions } from "@/actions/disciplinary";
import { recomputeAllStandings } from "@/lib/good-standing";
import { pruneExpiredRateLimits } from "@/lib/rate-limit";
import { writeAudit } from "@/lib/audit";

/**
 * Daily maintenance job.
 *
 * Wire this to Vercel Cron (vercel.json) or any external scheduler. Protected
 * by CRON_SECRET as a bearer token — the endpoint mutates membership status,
 * so it must not be publicly callable.
 *
 * Vercel Cron sends its own Authorization header when CRON_SECRET is set as an
 * environment variable, so no extra configuration is needed there.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured; refusing to run." },
      { status: 503 },
    );
  }

  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const startedAt = Date.now();

  // Each step is isolated: a failure in one must not stop the others, since
  // skipping expiry for a day is materially worse than skipping a reminder.
  const results = {
    reminders: { checked: 0, sent: 0 },
    expired: 0,
    standings: { processed: 0, changed: 0 },
    sanctionsServed: 0,
    rateLimitsPruned: 0,
    errors: [] as string[],
  };

  try {
    results.reminders = await sendRenewalReminders();
  } catch (error) {
    console.error("[cron] renewal reminders failed", error);
    results.errors.push("renewal-reminders");
  }

  try {
    results.expired = await expireLapsedMemberships();
  } catch (error) {
    console.error("[cron] membership expiry failed", error);
    results.errors.push("membership-expiry");
  }

  try {
    // Runs before the standing recompute so a lifted suspension is reflected
    // in the same pass rather than a day later.
    results.sanctionsServed = await expireServedSanctions();
  } catch (error) {
    console.error("[cron] sanction expiry failed", error);
    results.errors.push("sanction-expiry");
  }

  try {
    results.standings = await recomputeAllStandings();
  } catch (error) {
    console.error("[cron] standing recompute failed", error);
    results.errors.push("standing-recompute");
  }

  try {
    results.rateLimitsPruned = await pruneExpiredRateLimits();
  } catch (error) {
    console.error("[cron] rate-limit prune failed", error);
    results.errors.push("rate-limit-prune");
  }

  const durationMs = Date.now() - startedAt;

  await writeAudit({
    userId: null,
    action: "UPDATE",
    entityType: "System",
    entityLabel: "Daily maintenance",
    description: `Daily job ran in ${durationMs}ms: ${results.reminders.sent} renewal reminders sent, ${results.expired} memberships expired, ${results.sanctionsServed} suspensions completed, ${results.standings.changed} standings changed${
      results.errors.length > 0 ? `. Failures: ${results.errors.join(", ")}` : ""
    }`,
    newValue: results as never,
  });

  return NextResponse.json(
    { ok: results.errors.length === 0, durationMs, ...results },
    { status: results.errors.length === 0 ? 200 : 207 },
  );
}
