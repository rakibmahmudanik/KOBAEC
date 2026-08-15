import type { AuditAction, Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { getRequestMeta } from "@/lib/session";

type AuditInput = {
  userId: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  entityLabel?: string | null;
  description: string;
  oldValue?: Prisma.InputJsonValue | null;
  newValue?: Prisma.InputJsonValue | null;
};

/**
 * Writes an audit entry. Append-only by contract — nothing in the application
 * updates or deletes `audit_logs`, and the DB role used in production should
 * not hold UPDATE/DELETE on that table either.
 *
 * Never throws: a failed audit write must not roll back the business action
 * that triggered it, but it is logged loudly for investigation.
 */
export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    const { ipAddress, userAgent } = await getRequestMeta();
    await prisma.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        entityLabel: input.entityLabel ?? null,
        description: input.description,
        oldValue: input.oldValue ?? undefined,
        newValue: input.newValue ?? undefined,
        ipAddress,
        userAgent,
      },
    });
  } catch (error) {
    console.error("[audit] failed to write audit log", {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      error,
    });
  }
}

/**
 * Builds a diff of only the fields that actually changed, so audit rows stay
 * readable instead of storing whole records.
 */
export function diffFields<T extends Record<string, unknown>>(
  before: T,
  after: Partial<T>,
  fields: (keyof T)[],
): { oldValue: Prisma.InputJsonObject; newValue: Prisma.InputJsonObject } {
  const oldValue: Record<string, Prisma.InputJsonValue | null> = {};
  const newValue: Record<string, Prisma.InputJsonValue | null> = {};

  for (const field of fields) {
    if (after[field] === undefined) continue;
    if (before[field] !== after[field]) {
      oldValue[field as string] = (before[field] ?? null) as Prisma.InputJsonValue | null;
      newValue[field as string] = (after[field] ?? null) as Prisma.InputJsonValue | null;
    }
  }

  return {
    oldValue: oldValue as Prisma.InputJsonObject,
    newValue: newValue as Prisma.InputJsonObject,
  };
}
