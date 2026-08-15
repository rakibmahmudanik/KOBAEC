"use server";

import { revalidatePath } from "next/cache";
import QRCode from "qrcode";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { verifyPassword } from "@/lib/password";
import {
  generateTotpSecret,
  buildTotpUri,
  verifyTotp,
  generateBackupCodes,
} from "@/lib/totp";
import { writeAudit } from "@/lib/audit";
import { requires2FA } from "@/lib/permissions";

export type TwoFactorState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  /** Present only during enrolment, never persisted in plaintext. */
  setup?: { secret: string; qrDataUri: string; uri: string };
  /** Shown once, immediately after confirmation. */
  backupCodes?: string[];
};

/**
 * Step 1 of enrolment — generates a secret and its QR code.
 *
 * The secret is written to the user row but `twoFactorEnabled` stays false
 * and `twoFactorConfirmedAt` stays null until a valid code proves the
 * authenticator actually works. An abandoned enrolment therefore locks nobody out.
 */
export async function beginTwoFactorSetup(): Promise<TwoFactorState> {
  const user = await requireAuth();

  const secret = generateTotpSecret();
  const uri = buildTotpUri(secret, user.email);
  const qrDataUri = await QRCode.toDataURL(uri, {
    margin: 1,
    width: 240,
    errorCorrectionLevel: "M",
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { twoFactorSecret: secret, twoFactorConfirmedAt: null },
  });

  return { ok: true, setup: { secret, qrDataUri, uri } };
}

/**
 * Step 2 — confirms the authenticator is working and switches 2FA on.
 * Returns ten single-use backup codes; only their hashes are stored.
 */
export async function confirmTwoFactorSetup(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const user = await requireAuth();

  const code = String(formData.get("totp") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, errors: { totp: ["Enter the 6-digit code from your app"] } };
  }

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { twoFactorSecret: true, twoFactorEnabled: true },
  });

  if (!record?.twoFactorSecret) {
    return {
      ok: false,
      message: "Start the setup again — no pending secret was found for this account.",
    };
  }

  if (record.twoFactorEnabled) {
    return { ok: false, message: "Two-factor authentication is already enabled." };
  }

  if (!verifyTotp(code, record.twoFactorSecret)) {
    return {
      ok: false,
      errors: {
        totp: ["That code is not valid. Check your device clock and try the next code."],
      },
    };
  }

  const { plain, hashed } = generateBackupCodes();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      twoFactorEnabled: true,
      twoFactorConfirmedAt: new Date(),
      backupCodes: hashed,
    },
  });

  await writeAudit({
    userId: user.id,
    action: "TWO_FACTOR_ENABLED",
    entityType: "User",
    entityId: user.id,
    entityLabel: user.name,
    description: `${user.name} enabled two-factor authentication`,
  });

  revalidatePath("/account");

  return {
    ok: true,
    message: "Two-factor authentication is now active on this account.",
    backupCodes: plain,
  };
}

/**
 * Disabling requires the current password — a hijacked session should not be
 * able to strip the second factor off the account it hijacked.
 */
export async function disableTwoFactor(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const user = await requireAuth();

  if (requires2FA(user.systemRole)) {
    return {
      ok: false,
      message:
        "Two-factor authentication is mandatory for your role and cannot be switched off. Ask a super admin if you have lost your device.",
    };
  }

  const password = String(formData.get("password") ?? "");
  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });

  if (!record?.passwordHash || !(await verifyPassword(password, record.passwordHash))) {
    return { ok: false, errors: { password: ["Password is incorrect"] } };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorConfirmedAt: null,
      backupCodes: [],
    },
  });

  await writeAudit({
    userId: user.id,
    action: "TWO_FACTOR_DISABLED",
    entityType: "User",
    entityId: user.id,
    entityLabel: user.name,
    description: `${user.name} disabled two-factor authentication`,
  });

  revalidatePath("/account");

  return { ok: true, message: "Two-factor authentication has been switched off." };
}

/** Issues a fresh set of backup codes, invalidating any unused ones. */
export async function regenerateBackupCodes(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const user = await requireAuth();

  const password = String(formData.get("password") ?? "");
  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true, twoFactorEnabled: true },
  });

  if (!record?.twoFactorEnabled) {
    return { ok: false, message: "Two-factor authentication is not enabled." };
  }

  if (!record.passwordHash || !(await verifyPassword(password, record.passwordHash))) {
    return { ok: false, errors: { password: ["Password is incorrect"] } };
  }

  const { plain, hashed } = generateBackupCodes();

  await prisma.user.update({
    where: { id: user.id },
    data: { backupCodes: hashed },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "User",
    entityId: user.id,
    entityLabel: user.name,
    description: `${user.name} regenerated their two-factor backup codes`,
  });

  revalidatePath("/account");

  return {
    ok: true,
    message: "New backup codes issued. Previous codes no longer work.",
    backupCodes: plain,
  };
}

/**
 * Super-admin reset for a member who has lost their device. Clears the second
 * factor so the user can re-enrol; it does not sign them in.
 */
export async function resetUserTwoFactor(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const actor = await requireAuth();

  if (actor.systemRole !== "SUPER_ADMIN") {
    return { ok: false, message: "Only a super admin can reset another account's 2FA." };
  }

  const userId = String(formData.get("userId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  });
  if (!target) return { ok: false, message: "User not found." };

  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorConfirmedAt: null,
      backupCodes: [],
    },
  });

  await writeAudit({
    userId: actor.id,
    action: "TWO_FACTOR_DISABLED",
    entityType: "User",
    entityId: userId,
    entityLabel: target.name,
    description: `${actor.name} reset two-factor authentication for ${target.name} (${target.email}). Reason: ${reason}`,
  });

  revalidatePath("/admin/users");

  return {
    ok: true,
    message: `Two-factor reset for ${target.name}. They must re-enrol at next sign-in.`,
  };
}
