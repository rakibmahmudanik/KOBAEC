"use server";

import { revalidatePath, revalidateTag } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { agencyProfileSchema, fieldErrors } from "@/lib/validations";
import { writeAudit, diffFields } from "@/lib/audit";

export type AgencyActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

/**
 * Agency owners maintain their own contact details and public listing.
 *
 * Registration data (legal name, trade licence, TIN, owner identity) is
 * deliberately excluded — it was verified during the application and only
 * KOBAEC staff may change it.
 */
export async function updateAgencyProfile(
  _prev: AgencyActionState,
  formData: FormData,
): Promise<AgencyActionState> {
  const user = await requireAuth();

  if (!user.agencyId || !user.permissions.has("agency.profile.edit")) {
    return {
      ok: false,
      message: "Only the agency owner account can update the agency profile.",
    };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = agencyProfileSchema.safeParse({
    ...raw,
    isPubliclyListed: raw.isPubliclyListed === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const before = await prisma.agency.findUnique({
    where: { id: user.agencyId },
    select: {
      name: true,
      officeAddress: true,
      city: true,
      district: true,
      postalCode: true,
      phone: true,
      email: true,
      website: true,
      facebookUrl: true,
      linkedinUrl: true,
      publicBio: true,
      isPubliclyListed: true,
    },
  });

  if (!before) return { ok: false, message: "Agency record not found." };

  const data = parsed.data;

  await prisma.agency.update({
    where: { id: user.agencyId },
    data: {
      name: data.name,
      officeAddress: data.officeAddress,
      city: data.city,
      district: data.district || null,
      postalCode: data.postalCode || null,
      phone: data.phone,
      email: data.email,
      website: data.website || null,
      facebookUrl: data.facebookUrl || null,
      linkedinUrl: data.linkedinUrl || null,
      publicBio: data.publicBio || null,
      isPubliclyListed: data.isPubliclyListed,
    },
  });

  const { oldValue, newValue } = diffFields(before, data, [
    "name",
    "officeAddress",
    "city",
    "phone",
    "email",
    "website",
    "isPubliclyListed",
  ]);

  if (Object.keys(newValue).length > 0) {
    await writeAudit({
      userId: user.id,
      action: "UPDATE",
      entityType: "Agency",
      entityId: user.agencyId,
      entityLabel: before.name,
      description: `${user.name} updated the agency profile for ${before.name}`,
      oldValue,
      newValue,
    });
  }

  revalidateTag("members");
  revalidatePath("/portal/agency");
  revalidatePath("/members");

  return { ok: true, message: "Agency profile updated." };
}
