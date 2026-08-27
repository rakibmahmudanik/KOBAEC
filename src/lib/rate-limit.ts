import { prisma } from "@/lib/prisma";

/**
 * Database-backed fixed-window rate limiter.
 *
 * Chosen over an in-memory counter because Vercel runs multiple isolated
 * instances — a memory counter would reset unpredictably and let an attacker
 * spread attempts across lambdas. Swap the storage for Redis/Upstash if
 * request volume outgrows a Postgres round-trip per check.
 *
 * Two shapes, because "how many times did you try" and "how many times did you
 * succeed" are different questions:
 *
 *   checkRateLimit    counts the attempt as it checks. Right for logins, where
 *                     a wrong password is exactly what needs limiting.
 *   peek + consume    checks without counting, and counts only once the work
 *                     actually completed. Right for a long form, where a
 *                     rejected field is the applicant being helped, not abuse,
 *                     and must not burn their quota.
 */
export async function checkRateLimit(
  key: string,
  opts: { max: number; windowMs: number },
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + opts.windowMs);

  const existing = await prisma.rateLimit.findUnique({ where: { key } });

  if (!existing || existing.expiresAt <= now) {
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, windowStart: now, expiresAt },
      update: { count: 1, windowStart: now, expiresAt },
    });
    return { allowed: true, remaining: opts.max - 1, resetAt: expiresAt };
  }

  if (existing.count >= opts.max) {
    return { allowed: false, remaining: 0, resetAt: existing.expiresAt };
  }

  const updated = await prisma.rateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  });

  return {
    allowed: true,
    remaining: Math.max(0, opts.max - updated.count),
    resetAt: existing.expiresAt,
  };
}

/** Housekeeping — call from a cron route. */
export async function pruneExpiredRateLimits(): Promise<number> {
  const { count } = await prisma.rateLimit.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
  return count;
}

/** Reads the counter without touching it. */
export async function peekRateLimit(
  key: string,
  max: number,
): Promise<{ allowed: boolean; remaining: number; resetAt: Date | null }> {
  const now = new Date();
  const existing = await prisma.rateLimit.findUnique({ where: { key } });

  if (!existing || existing.expiresAt <= now) {
    return { allowed: true, remaining: max, resetAt: null };
  }

  return {
    allowed: existing.count < max,
    remaining: Math.max(0, max - existing.count),
    resetAt: existing.expiresAt,
  };
}

/** Counts one use, opening a fresh window if the last one has expired. */
export async function consumeRateLimit(
  key: string,
  windowMs: number,
): Promise<void> {
  const now = new Date();
  const existing = await prisma.rateLimit.findUnique({ where: { key } });

  if (!existing || existing.expiresAt <= now) {
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, windowStart: now, expiresAt: new Date(now.getTime() + windowMs) },
      update: { count: 1, windowStart: now, expiresAt: new Date(now.getTime() + windowMs) },
    });
    return;
  }

  await prisma.rateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
}
