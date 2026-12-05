"use server";

import { revalidatePath, revalidateTag } from "next/cache";

import { requirePermission } from "@/lib/session";
import { setSetting, clearSettingsCache } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export type SettingsActionState = { ok: boolean; message?: string };

/**
 * Persists a group of settings.
 *
 * Values arrive as form strings; the declared field type decides how each is
 * coerced before storage, so a numeric setting never lands in the JSON column
 * as `"12"`.
 */
export async function updateSettings(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const user = await requirePermission("settings.manage");

  const types = JSON.parse(String(formData.get("__types") ?? "{}")) as Record<
    string,
    "text" | "textarea" | "number" | "boolean"
  >;

  const changed: Record<string, unknown> = {};

  for (const [key, type] of Object.entries(types)) {
    const raw = formData.get(key);

    let value: unknown;
    switch (type) {
      case "boolean":
        value = raw === "on";
        break;
      case "number": {
        const n = Number(raw);
        if (Number.isNaN(n)) {
          return { ok: false, message: `"${key}" must be a number.` };
        }
        value = n;
        break;
      }
      default:
        value = String(raw ?? "");
    }

    const existing = await prisma.systemSetting.findUnique({ where: { key } });
    const before = existing?.value;

    if (JSON.stringify(before) !== JSON.stringify(value)) {
      await setSetting(key, value, user.id);
      changed[key] = value;
    }
  }

  clearSettingsCache();

  if (Object.keys(changed).length > 0) {
    await writeAudit({
      userId: user.id,
      action: "UPDATE",
      entityType: "SystemSetting",
      entityLabel: Object.keys(changed).join(", "),
      description: `${user.name} changed ${Object.keys(changed).length} system setting(s): ${Object.keys(changed).join(", ")}`,
      newValue: changed as never,
    });
  }

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");

  return {
    ok: true,
    message:
      Object.keys(changed).length === 0
        ? "No changes to save."
        : `${Object.keys(changed).length} setting(s) updated.`,
  };
}
