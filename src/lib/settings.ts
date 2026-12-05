import { prisma } from "@/lib/prisma";

/**
 * Typed accessor over the `system_settings` key/value table.
 *
 * Settings are read on nearly every request (org name, membership prefix,
 * fee amounts), so results are memoised for the lifetime of the server
 * instance and invalidated explicitly on write.
 */

export const SETTING_DEFAULTS = {
  "org.name": "KOBAEC",
  "org.fullName": "Korea Bangladesh Education Council",
  "org.tagline":
    "Building Trust, Ethics & Professional Standards in Bangladesh–Korea Education Consultancy",
  "org.logoUrl": "",
  "org.address": "Dhaka, Bangladesh",
  "org.email": "info@kobaec.org",
  "org.phone": "+880 000 000000",
  "org.facebook": "",
  "org.linkedin": "",

  "membership.prefix": "KOBAEC",
  "membership.durationMonths": 12,
  "membership.feeAmount": 25000,
  "membership.currency": "BDT",
  "membership.renewalReminderDays": [60, 30, 14, 7, 1],
  "membership.gracePeriodDays": 30,

  /// Shown on the application form so applicants know where to send the fee.
  /// Must be configured by an administrator under Settings before applications open.
  "membership.paymentInstructions": "",

  "standing.requireFeePaid": true,
  "standing.requireDocumentsValid": true,
  "standing.requirePoliciesAccepted": true,
  "standing.requireNoCriticalDiscipline": true,

  "features.studentRegistration": false,
  "features.publicDirectory": true,
  "features.publicNews": true,

  "security.sessionHours": 8,
  "security.require2faForStaff": true,

  "notifications.emailEnabled": true,
  "notifications.smsEnabled": false,
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

const cache = new Map<string, unknown>();

export async function getSetting<T>(
  key: SettingKey | string,
  fallback?: T,
): Promise<T> {
  if (cache.has(key)) return cache.get(key) as T;

  const row = await prisma.systemSetting.findUnique({ where: { key } });
  const value =
    row?.value !== undefined && row?.value !== null
      ? (row.value as T)
      : ((fallback ??
          (SETTING_DEFAULTS as Record<string, unknown>)[key]) as T);

  cache.set(key, value);
  return value;
}

export async function getSettings(
  keys: (SettingKey | string)[],
): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {};
  const missingKeys: string[] = [];

  for (const key of keys) {
    if (cache.has(key)) {
      result[key] = cache.get(key);
    } else {
      missingKeys.push(key);
    }
  }

  if (missingKeys.length === 0) return result;

  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: missingKeys } },
    select: { key: true, value: true },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));

  for (const key of missingKeys) {
    result[key] =
      map.get(key) ?? (SETTING_DEFAULTS as Record<string, unknown>)[key];
    cache.set(key, result[key]);
  }
  return result;
}

export async function setSetting(
  key: SettingKey | string,
  value: unknown,
  updatedById?: string,
  meta?: { group?: string; label?: string; isPublic?: boolean },
): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key },
    create: {
      key,
      value: value as never,
      group: meta?.group ?? key.split(".")[0] ?? "organization",
      label: meta?.label,
      isPublic: meta?.isPublic ?? false,
      updatedById,
    },
    update: { value: value as never, updatedById },
  });
  cache.set(key, value);
}

/** Call after bulk settings writes. */
export function clearSettingsCache(): void {
  cache.clear();
}

const PLACEHOLDER_PAYMENT_PATTERNS = [
  "0000 0000 0000",
  "Example Bank",
  "01XXXXXXXXX",
];

/** Returns true only when real payment instructions have been configured in settings. */
export function isPaymentInstructionsConfigured(
  instructions: string | null | undefined,
): boolean {
  const trimmed = instructions?.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_PAYMENT_PATTERNS.some((pattern) =>
    trimmed.includes(pattern),
  );
}

/** Organisation identity used across the public site, emails and certificates. */
export async function getOrgProfile() {
  const s = await getSettings([
    "org.name",
    "org.fullName",
    "org.tagline",
    "org.logoUrl",
    "org.address",
    "org.email",
    "org.phone",
    "org.facebook",
    "org.linkedin",
  ]);
  return {
    name: s["org.name"] as string,
    fullName: s["org.fullName"] as string,
    tagline: s["org.tagline"] as string,
    logoUrl: s["org.logoUrl"] as string,
    address: s["org.address"] as string,
    email: s["org.email"] as string,
    phone: s["org.phone"] as string,
    facebook: s["org.facebook"] as string,
    linkedin: s["org.linkedin"] as string,
  };
}
