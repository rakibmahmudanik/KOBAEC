import { PrismaClient } from "@prisma/client";

/**
 * Single Prisma instance. Next.js dev mode re-executes modules on every hot
 * reload, so the client is cached on `globalThis` to avoid exhausting the
 * Postgres connection pool.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? process.env.PRISMA_LOG_QUERIES === "1"
          ? ["query", "error", "warn"]
          : ["error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/** Standard filter for soft-deletable models. */
export const notDeleted = { deletedAt: null } as const;
