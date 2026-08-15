import { prisma } from "@/lib/prisma";

/**
 * Database-backed fixed-window rate limiter.
 *
 * Chosen over an in-memory counter because Vercel runs multiple isolated
 * instances — a memory counter would reset unpredictably and let an attacker
 * spread attempts across lambdas. Swap the storage for Redis/Upstash if
 * request volume outgrows a Postgres round-trip per check.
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
