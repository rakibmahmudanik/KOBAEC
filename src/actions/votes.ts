"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/session";
import { notify, agencyOwnerIds, absoluteUrl } from "@/lib/notifications";
import { writeAudit } from "@/lib/audit";
import { fieldErrors } from "@/lib/validations";
import { formatDate } from "@/lib/utils";

export type VoteActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const voteSchema = z.object({
  title: z.string().trim().min(3, "Enter a title"),
  question: z.string().trim().min(10, "State the question being put to members"),
  description: z.string().trim().optional(),
  type: z.enum(["POLICY", "RESOLUTION", "EXECUTIVE_ELECTION", "GENERAL_SURVEY"]),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  options: z.string().min(1, "Add at least two options"),
  isAnonymous: z.coerce.boolean().default(false),
  allowAbstain: z.coerce.boolean().default(true),
  resultVisibility: z.enum(["ALWAYS", "AFTER_CLOSE", "ADMIN_ONLY"]),
  quorumPercent: z.coerce.number().int().min(0).max(100).default(0),
  openNow: z.coerce.boolean().default(false),
});

/**
 * Creates a vote and freezes its electorate.
 *
 * Eligibility rows are written at creation from the agencies active *at that
 * moment*. An agency admitted mid-vote does not gain a ballot, and one
 * suspended mid-vote keeps the ballot it was entitled to — the denominator for
 * quorum has to be stable or the result is arguable.
 */
export async function createVote(
  _prev: VoteActionState,
  formData: FormData,
): Promise<VoteActionState> {
  const user = await requirePermission("votes.manage");

  const raw = Object.fromEntries(formData.entries());
  const parsed = voteSchema.safeParse({
    ...raw,
    isAnonymous: raw.isAnonymous === "on",
    allowAbstain: raw.allowAbstain !== "off",
    openNow: raw.openNow === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  if (data.endsAt <= data.startsAt) {
    return { ok: false, errors: { endsAt: ["Closing time must be after the opening time"] } };
  }

  const optionLabels = data.options
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (optionLabels.length < 2) {
    return { ok: false, errors: { options: ["Provide at least two options, one per line"] } };
  }

  const eligibleAgencies = await prisma.agency.findMany({
    where: { deletedAt: null, status: "ACTIVE" },
    select: { id: true },
  });

  if (eligibleAgencies.length === 0) {
    return { ok: false, message: "There are no active member agencies to vote." };
  }

  const vote = await prisma.$transaction(async (tx) => {
    const created = await tx.vote.create({
      data: {
        title: data.title,
        question: data.question,
        description: data.description || null,
        type: data.type,
        status: data.openNow ? "OPEN" : "SCHEDULED",
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        isAnonymous: data.isAnonymous,
        allowAbstain: data.allowAbstain,
        resultVisibility: data.resultVisibility,
        quorumPercent: data.quorumPercent,
        createdById: user.id,
      },
    });

    await tx.voteOption.createMany({
      data: optionLabels.map((label, i) => ({
        voteId: created.id,
        label,
        displayOrder: i,
      })),
    });

    if (data.allowAbstain) {
      await tx.voteOption.create({
        data: {
          voteId: created.id,
          label: "Abstain",
          displayOrder: optionLabels.length,
        },
      });
    }

    await tx.voteEligibility.createMany({
      data: eligibleAgencies.map((a) => ({ voteId: created.id, agencyId: a.id })),
    });

    return created;
  });

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "Vote",
    entityId: vote.id,
    entityLabel: vote.title,
    description: `${user.name} created the ${data.type.toLowerCase().replace(/_/g, " ")} "${data.title}" with ${eligibleAgencies.length} eligible voters`,
  });

  if (data.openNow) {
    await notifyVoteOpened(vote.id, vote.title, data.question, data.endsAt);
  }

  revalidatePath("/admin/votes");
  redirect(`/admin/votes/${vote.id}`);
}

async function notifyVoteOpened(
  voteId: string,
  title: string,
  question: string,
  endsAt: Date,
) {
  const eligibility = await prisma.voteEligibility.findMany({
    where: { voteId },
    select: { agencyId: true },
  });

  // Only owners can cast the agency's single ballot, so only owners are told.
  const owners = await agencyOwnerIds(eligibility.map((e) => e.agencyId));
  const url = absoluteUrl(`/portal/votes/${voteId}`);

  await notify({
    userIds: owners,
    type: "VOTE_OPENED",
    title: `Vote open: ${title}`,
    body: question,
    actionUrl: `/portal/votes/${voteId}`,
    entityType: "Vote",
    entityId: voteId,
    email: {
      subject: `KOBAEC vote open: ${title}`,
      html: `<p>A vote is now open for member agencies.</p>
             <p><strong>${question}</strong></p>
             <p>Voting closes on ${formatDate(endsAt)}. One ballot per member agency, cast by the owner account.</p>
             <p><a href="${url}">Cast your vote</a></p>`,
    },
  });
}

const ballotSchema = z.object({
  voteId: z.string().min(1),
  optionId: z.string().min(1, "Choose an option"),
});

/**
 * Casts the agency's ballot.
 *
 * One ballot per agency, enforced by a unique index on (voteId, agencyId) as
 * well as by this check — a double-submit races the index, not the read.
 */
export async function castVote(
  _prev: VoteActionState,
  formData: FormData,
): Promise<VoteActionState> {
  const user = await requireAuth();

  if (!user.permissions.has("votes.cast") || !user.agencyId) {
    return {
      ok: false,
      message: "Only the agency owner account can cast the agency's ballot.",
    };
  }

  const parsed = ballotSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const vote = await prisma.vote.findFirst({
    where: { id: parsed.data.voteId, deletedAt: null },
    select: {
      id: true,
      title: true,
      status: true,
      startsAt: true,
      endsAt: true,
      isAnonymous: true,
    },
  });
  if (!vote) return { ok: false, message: "Vote not found." };

  const now = new Date();
  if (vote.status !== "OPEN" || now < vote.startsAt) {
    return { ok: false, message: "This vote is not currently open." };
  }
  if (now > vote.endsAt) {
    return { ok: false, message: "Voting has closed." };
  }

  const eligibility = await prisma.voteEligibility.findUnique({
    where: { voteId_agencyId: { voteId: vote.id, agencyId: user.agencyId } },
    select: { hasVoted: true },
  });

  if (!eligibility) {
    return { ok: false, message: "Your agency is not on the electorate for this vote." };
  }
  if (eligibility.hasVoted) {
    return { ok: false, message: "Your agency has already voted." };
  }

  const option = await prisma.voteOption.findFirst({
    where: { id: parsed.data.optionId, voteId: vote.id },
    select: { id: true, label: true },
  });
  if (!option) return { ok: false, message: "That option does not belong to this vote." };

  try {
    await prisma.$transaction([
      prisma.voteResponse.create({
        data: {
          voteId: vote.id,
          optionId: option.id,
          // An anonymous ballot stores no voter identity at all. Turnout is
          // still accurate because eligibility.hasVoted is tracked separately.
          agencyId: vote.isAnonymous ? null : user.agencyId,
          userId: vote.isAnonymous ? null : user.id,
        },
      }),
      prisma.voteEligibility.update({
        where: { voteId_agencyId: { voteId: vote.id, agencyId: user.agencyId } },
        data: { hasVoted: true },
      }),
    ]);
  } catch {
    return { ok: false, message: "Your agency has already voted." };
  }

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "VoteResponse",
    entityId: vote.id,
    entityLabel: vote.title,
    // The choice is deliberately not recorded in the audit description — the
    // audit log is widely readable, the ballot is not.
    description: `${user.agency?.name ?? "An agency"} cast a ballot in "${vote.title}"`,
  });

  revalidatePath(`/portal/votes/${vote.id}`);
  revalidatePath("/portal/votes");

  return { ok: true, message: "Your vote has been recorded." };
}

export async function changeVoteStatus(
  _prev: VoteActionState,
  formData: FormData,
): Promise<VoteActionState> {
  const user = await requirePermission("votes.manage");

  const voteId = String(formData.get("voteId") ?? "");
  const status = String(formData.get("status") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!["OPEN", "CLOSED", "CANCELLED"].includes(status)) {
    return { ok: false, message: "Unknown vote status." };
  }

  if (status === "CANCELLED" && reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const vote = await prisma.vote.findUnique({
    where: { id: voteId },
    select: { id: true, title: true, question: true, status: true, endsAt: true },
  });
  if (!vote) return { ok: false, message: "Vote not found." };

  await prisma.vote.update({
    where: { id: voteId },
    data: { status: status as never },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "Vote",
    entityId: voteId,
    entityLabel: vote.title,
    description: `${user.name} changed the vote "${vote.title}" from ${vote.status} to ${status}${reason ? `. Reason: ${reason}` : ""}`,
    oldValue: { status: vote.status },
    newValue: { status, reason: reason || null },
  });

  if (status === "OPEN") {
    await notifyVoteOpened(vote.id, vote.title, vote.question, vote.endsAt);
  }

  revalidatePath("/admin/votes");
  revalidatePath(`/admin/votes/${voteId}`);
  revalidatePath("/portal/votes");

  return { ok: true, message: `Vote ${status.toLowerCase()}.` };
}

/**
 * Tallies a vote and reports whether quorum was met.
 * Turnout is computed from eligibility rows, so it is correct for anonymous
 * votes where no ballot carries an agency ID.
 */
export async function tallyVote(voteId: string) {
  const [vote, options, eligibility, responses] = await Promise.all([
    prisma.vote.findUnique({
      where: { id: voteId },
      select: {
        id: true,
        title: true,
        question: true,
        description: true,
        type: true,
        status: true,
        startsAt: true,
        endsAt: true,
        isAnonymous: true,
        quorumPercent: true,
        resultVisibility: true,
      },
    }),
    prisma.voteOption.findMany({
      where: { voteId },
      orderBy: { displayOrder: "asc" },
      select: { id: true, label: true, _count: { select: { responses: true } } },
    }),
    prisma.voteEligibility.findMany({
      where: { voteId },
      select: { hasVoted: true },
    }),
    prisma.voteResponse.count({ where: { voteId } }),
  ]);

  if (!vote) return null;

  const eligible = eligibility.length;
  const voted = eligibility.filter((e) => e.hasVoted).length;
  const participation = eligible > 0 ? Math.round((voted / eligible) * 100) : 0;
  const quorumMet = participation >= vote.quorumPercent;

  const results = options.map((option) => ({
    id: option.id,
    label: option.label,
    count: option._count.responses,
    percent: responses > 0 ? Math.round((option._count.responses / responses) * 100) : 0,
  }));

  const winner = results.reduce<(typeof results)[number] | null>(
    (best, current) =>
      current.label !== "Abstain" && (!best || current.count > best.count) ? current : best,
    null,
  );

  return {
    vote,
    results,
    eligible,
    voted,
    participation,
    quorumMet,
    totalBallots: responses,
    winner,
  };
}
