"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { uploadFile, deleteFile } from "@/lib/storage";
import { writeAudit } from "@/lib/audit";
import { fieldErrors } from "@/lib/validations";
import {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  CATEGORY_LABELS,
  generateFinanceReference,
} from "@/lib/finance";
import { getSetting } from "@/lib/settings";

export type FinanceActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES] as const;

const transactionSchema = z.object({
  direction: z.enum(["INCOME", "EXPENSE"]),
  category: z.enum(ALL_CATEGORIES),
  amount: z.coerce
    .number({ invalid_type_error: "Enter the amount" })
    .positive("Enter an amount greater than zero"),
  occurredAt: z.coerce.date({ invalid_type_error: "Enter the date the money moved" }),
  description: z
    .string()
    .trim()
    .min(4, "Say what this was for — it is the line that appears in the ledger"),
  counterparty: z.string().trim().optional(),
  method: z.string().trim().optional(),
  transactionRef: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

/** Rejects an income category on an expense and vice versa. */
function categoryMatchesDirection(direction: string, category: string): boolean {
  return direction === "INCOME"
    ? (INCOME_CATEGORIES as readonly string[]).includes(category)
    : (EXPENSE_CATEGORIES as readonly string[]).includes(category);
}

/**
 * Records an expense, or income that did not arrive as a member payment.
 *
 * Member fees are never entered here — they are written by the approval and
 * renewal flows that verify them. Letting someone hand-key a membership fee
 * would put the same money in the books twice.
 */
export async function recordTransaction(
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  const user = await requirePermission("finance.manage");

  const parsed = transactionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  if (!categoryMatchesDirection(data.direction, data.category)) {
    return {
      ok: false,
      errors: { category: ["That category does not belong to this kind of entry"] },
    };
  }

  if (data.occurredAt > new Date()) {
    return { ok: false, errors: { occurredAt: ["The date cannot be in the future"] } };
  }

  // Upload before the row exists so a storage failure does not leave an entry
  // claiming a receipt it never got.
  const file = formData.get("receipt");
  let receipt: {
    key: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
  } | null = null;

  if (file instanceof File && file.size > 0) {
    try {
      receipt = await uploadFile("finance", {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer: Buffer.from(await file.arrayBuffer()),
      });
    } catch (error) {
      console.error("[finance] receipt upload failed", error);
      return {
        ok: false,
        errors: {
          receipt: [
            error instanceof Error ? error.message : "Upload failed. Check the file.",
          ],
        },
      };
    }
  }

  const currency = await getSetting<string>("membership.currency", "BDT");
  const referenceNumber = await generateFinanceReference(data.direction);

  const created = await prisma.financeTransaction.create({
    data: {
      referenceNumber,
      direction: data.direction,
      category: data.category,
      amount: data.amount,
      currency,
      occurredAt: data.occurredAt,
      description: data.description,
      counterparty: data.counterparty || null,
      method: data.method || null,
      transactionRef: data.transactionRef || null,
      note: data.note || null,
      recordedById: user.id,
      ...(receipt
        ? {
            receiptFileKey: receipt.key,
            receiptFileName: receipt.fileName,
            receiptFileSize: receipt.fileSize,
            receiptMimeType: receipt.mimeType,
          }
        : {}),
    },
  });

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "FinanceTransaction",
    entityId: created.id,
    entityLabel: referenceNumber,
    description: `${user.name} recorded ${data.direction.toLowerCase()} ${referenceNumber}: ${currency} ${data.amount.toLocaleString()} — ${CATEGORY_LABELS[data.category]}, ${data.description}${receipt ? " (receipt attached)" : " (no receipt)"}`,
  });

  revalidatePath("/admin/finance");

  return {
    ok: true,
    message: `${data.direction === "INCOME" ? "Income" : "Expense"} ${referenceNumber} recorded.`,
  };
}

export async function updateTransaction(
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  const user = await requirePermission("finance.manage");

  const id = String(formData.get("transactionId") ?? "");
  const parsed = transactionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  if (!categoryMatchesDirection(data.direction, data.category)) {
    return {
      ok: false,
      errors: { category: ["That category does not belong to this kind of entry"] },
    };
  }

  const before = await prisma.financeTransaction.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      referenceNumber: true,
      direction: true,
      amount: true,
      currency: true,
      category: true,
      description: true,
    },
  });
  if (!before) return { ok: false, message: "Entry not found." };

  // The reference encodes the direction, so flipping it would leave an expense
  // filed under an INC- number. Delete and re-record instead.
  if (before.direction !== data.direction) {
    return {
      ok: false,
      message:
        "An entry cannot be switched between income and expense — its reference number encodes which it is. Delete it and record a new one.",
    };
  }

  await prisma.financeTransaction.update({
    where: { id },
    data: {
      category: data.category,
      amount: data.amount,
      occurredAt: data.occurredAt,
      description: data.description,
      counterparty: data.counterparty || null,
      method: data.method || null,
      transactionRef: data.transactionRef || null,
      note: data.note || null,
    },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "FinanceTransaction",
    entityId: id,
    entityLabel: before.referenceNumber,
    description: `${user.name} amended ${before.referenceNumber}`,
    oldValue: {
      amount: before.amount.toString(),
      category: before.category,
      description: before.description,
    },
    newValue: {
      amount: String(data.amount),
      category: data.category,
      description: data.description,
    },
  });

  revalidatePath("/admin/finance");
  return { ok: true, message: `${before.referenceNumber} updated.` };
}

/**
 * Removes an entry from the books.
 *
 * Soft delete: the row stays so the audit entry resolves and the reference
 * number is never reused. The receipt file goes, since keeping it would leave
 * an unreferenced document in storage.
 */
export async function deleteTransaction(
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  const user = await requirePermission("finance.manage");

  const id = String(formData.get("transactionId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const entry = await prisma.financeTransaction.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      referenceNumber: true,
      amount: true,
      currency: true,
      description: true,
      receiptFileKey: true,
    },
  });
  if (!entry) return { ok: false, message: "Entry not found." };

  await prisma.financeTransaction.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  if (entry.receiptFileKey) {
    await deleteFile(entry.receiptFileKey).catch((error) =>
      console.error("[finance] receipt delete failed", error),
    );
  }

  await writeAudit({
    userId: user.id,
    action: "DELETE",
    entityType: "FinanceTransaction",
    entityId: id,
    entityLabel: entry.referenceNumber,
    description: `${user.name} removed ${entry.referenceNumber} (${entry.currency} ${Number(entry.amount).toLocaleString()} — ${entry.description}). Reason: ${reason}`,
  });

  revalidatePath("/admin/finance");
  return { ok: true, message: `${entry.referenceNumber} removed from the books.` };
}
