import { NextResponse, type NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { toCsv, csvResponse, type CsvColumn } from "@/lib/csv";
import { writeAudit } from "@/lib/audit";
import { humanizeEnum } from "@/lib/utils";
import type { PermissionKey } from "@/lib/permissions";
import { getLedger, resolvePeriod } from "@/lib/finance";

/**
 * CSV export endpoint.
 *
 * Each report declares the permission it needs, and exports are written to the
 * audit log — bulk extraction of the member roster is exactly the kind of event
 * an association wants a record of.
 */
const REPORTS: Record<
  string,
  {
    permission: PermissionKey;
    label: string;
    /** Receives the request so a report can read filters from the query string. */
    build: (request: NextRequest) => Promise<string>;
  }
> = {
  members: {
    permission: "members.export",
    label: "member agencies",
    build: async () => {
      const agencies = await prisma.agency.findMany({
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        select: {
          membershipId: true,
          name: true,
          legalName: true,
          city: true,
          district: true,
          phone: true,
          email: true,
          website: true,
          ownerName: true,
          ownerPhone: true,
          ownerEmail: true,
          status: true,
          standingStatus: true,
          memberSince: true,
          tradeLicenseNo: true,
          isPubliclyListed: true,
          memberships: {
            where: { deletedAt: null },
            orderBy: { expiryDate: "desc" },
            take: 1,
            select: { type: true, expiryDate: true, feePaid: true },
          },
        },
      });

      type Row = (typeof agencies)[number];
      const columns: CsvColumn<Row>[] = [
        { header: "Membership ID", value: (r) => r.membershipId },
        { header: "Agency name", value: (r) => r.name },
        { header: "Legal name", value: (r) => r.legalName },
        { header: "City", value: (r) => r.city },
        { header: "District", value: (r) => r.district },
        { header: "Phone", value: (r) => r.phone },
        { header: "Email", value: (r) => r.email },
        { header: "Website", value: (r) => r.website },
        { header: "Owner", value: (r) => r.ownerName },
        { header: "Owner phone", value: (r) => r.ownerPhone },
        { header: "Owner email", value: (r) => r.ownerEmail },
        { header: "Trade licence", value: (r) => r.tradeLicenseNo },
        { header: "Status", value: (r) => humanizeEnum(r.status) },
        { header: "Good standing", value: (r) => humanizeEnum(r.standingStatus) },
        { header: "Member since", value: (r) => r.memberSince },
        {
          header: "Membership type",
          value: (r) => (r.memberships[0] ? humanizeEnum(r.memberships[0].type) : ""),
        },
        { header: "Expires", value: (r) => r.memberships[0]?.expiryDate },
        { header: "Fee paid", value: (r) => r.memberships[0]?.feePaid },
        { header: "Publicly listed", value: (r) => r.isPubliclyListed },
      ];

      return toCsv(agencies, columns);
    },
  },

  "policy-acceptance": {
    permission: "reports.export",
    label: "policy acceptance",
    build: async () => {
      const acceptances = await prisma.policyAcceptance.findMany({
        orderBy: { acceptedAt: "desc" },
        select: {
          acceptedAt: true,
          versionLabel: true,
          ipAddress: true,
          agency: { select: { name: true, membershipId: true } },
          user: { select: { name: true, email: true } },
          policyVersion: {
            select: { policy: { select: { title: true, category: true } } },
          },
        },
      });

      type Row = (typeof acceptances)[number];
      const columns: CsvColumn<Row>[] = [
        { header: "Membership ID", value: (r) => r.agency.membershipId },
        { header: "Agency", value: (r) => r.agency.name },
        { header: "Policy", value: (r) => r.policyVersion.policy.title },
        {
          header: "Category",
          value: (r) => humanizeEnum(r.policyVersion.policy.category),
        },
        { header: "Version", value: (r) => r.versionLabel },
        { header: "Accepted by", value: (r) => r.user.name },
        { header: "Email", value: (r) => r.user.email },
        { header: "Accepted at", value: (r) => r.acceptedAt.toISOString() },
        { header: "IP address", value: (r) => r.ipAddress },
      ];

      return toCsv(acceptances, columns);
    },
  },

  renewals: {
    permission: "reports.export",
    label: "renewals and payments",
    build: async () => {
      const memberships = await prisma.membership.findMany({
        where: { deletedAt: null },
        orderBy: { expiryDate: "desc" },
        select: {
          type: true,
          status: true,
          startDate: true,
          expiryDate: true,
          feeAmount: true,
          currency: true,
          feePaid: true,
          certificateSerial: true,
          agency: { select: { name: true, membershipId: true, city: true } },
          payments: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              referenceNumber: true,
              method: true,
              transactionRef: true,
              status: true,
              paidAt: true,
            },
          },
        },
      });

      type Row = (typeof memberships)[number];
      const columns: CsvColumn<Row>[] = [
        { header: "Membership ID", value: (r) => r.agency.membershipId },
        { header: "Agency", value: (r) => r.agency.name },
        { header: "City", value: (r) => r.agency.city },
        { header: "Type", value: (r) => humanizeEnum(r.type) },
        { header: "Status", value: (r) => humanizeEnum(r.status) },
        { header: "Term start", value: (r) => r.startDate },
        { header: "Term expiry", value: (r) => r.expiryDate },
        { header: "Fee", value: (r) => r.feeAmount?.toString() },
        { header: "Currency", value: (r) => r.currency },
        { header: "Fee paid", value: (r) => r.feePaid },
        { header: "Payment reference", value: (r) => r.payments[0]?.referenceNumber },
        { header: "Payment method", value: (r) => r.payments[0]?.method },
        { header: "Transaction reference", value: (r) => r.payments[0]?.transactionRef },
        {
          header: "Payment status",
          value: (r) => (r.payments[0] ? humanizeEnum(r.payments[0].status) : ""),
        },
        { header: "Paid at", value: (r) => r.payments[0]?.paidAt },
        { header: "Certificate serial", value: (r) => r.certificateSerial },
      ];

      return toCsv(memberships, columns);
    },
  },

  "vote-participation": {
    permission: "reports.export",
    label: "voting participation",
    build: async () => {
      const eligibility = await prisma.voteEligibility.findMany({
        orderBy: [{ vote: { endsAt: "desc" } }, { agency: { name: "asc" } }],
        select: {
          hasVoted: true,
          agency: { select: { name: true, membershipId: true } },
          vote: {
            select: {
              title: true,
              type: true,
              status: true,
              startsAt: true,
              endsAt: true,
              isAnonymous: true,
            },
          },
        },
      });

      type Row = (typeof eligibility)[number];
      const columns: CsvColumn<Row>[] = [
        { header: "Vote", value: (r) => r.vote.title },
        { header: "Type", value: (r) => humanizeEnum(r.vote.type) },
        { header: "Vote status", value: (r) => humanizeEnum(r.vote.status) },
        { header: "Opened", value: (r) => r.vote.startsAt },
        { header: "Closed", value: (r) => r.vote.endsAt },
        { header: "Membership ID", value: (r) => r.agency.membershipId },
        { header: "Agency", value: (r) => r.agency.name },
        { header: "Voted", value: (r) => r.hasVoted },
        // The choice itself is deliberately absent: for anonymous ballots it
        // does not exist, and exporting it for named ones invites misuse.
      ];

      return toCsv(eligibility, columns);
    },
  },

  "meeting-attendance": {
    permission: "reports.export",
    label: "meeting attendance",
    build: async () => {
      const attendees = await prisma.meetingAttendee.findMany({
        orderBy: [{ meeting: { scheduledAt: "desc" } }],
        select: {
          rsvp: true,
          respondedAt: true,
          checkedInAt: true,
          note: true,
          user: { select: { name: true, email: true } },
          agency: { select: { name: true, membershipId: true } },
          meeting: {
            select: { title: true, type: true, scheduledAt: true, status: true },
          },
        },
      });

      type Row = (typeof attendees)[number];
      const columns: CsvColumn<Row>[] = [
        { header: "Meeting", value: (r) => r.meeting.title },
        { header: "Type", value: (r) => humanizeEnum(r.meeting.type) },
        { header: "Scheduled", value: (r) => r.meeting.scheduledAt },
        { header: "Meeting status", value: (r) => humanizeEnum(r.meeting.status) },
        { header: "Membership ID", value: (r) => r.agency?.membershipId },
        { header: "Agency", value: (r) => r.agency?.name },
        { header: "Person", value: (r) => r.user.name },
        { header: "Email", value: (r) => r.user.email },
        { header: "Response", value: (r) => humanizeEnum(r.rsvp) },
        { header: "Responded at", value: (r) => r.respondedAt },
        { header: "Checked in", value: (r) => r.checkedInAt },
        { header: "Note", value: (r) => r.note },
      ];

      return toCsv(attendees, columns);
    },
  },

  finance: {
    permission: "finance.export",
    label: "finance ledger",
    build: async (request) => {
      const key = request.nextUrl.searchParams.get("period") ?? "this-year";
      const period = resolvePeriod(key, new Date());
      const rows = await getLedger(period);

      const columns: CsvColumn<(typeof rows)[number]>[] = [
        { header: "Date", value: (r) => r.date },
        { header: "Reference", value: (r) => r.reference },
        { header: "Type", value: (r) => humanizeEnum(r.direction) },
        { header: "Category", value: (r) => r.category },
        { header: "Description", value: (r) => r.description },
        { header: "Counterparty", value: (r) => r.counterparty },
        // Signed, so a spreadsheet sums the column straight to net.
        {
          header: "Amount",
          value: (r) => (r.direction === "INCOME" ? r.amount : -r.amount),
        },
        { header: "Currency", value: (r) => r.currency },
        { header: "Method", value: (r) => r.method },
        { header: "Transaction reference", value: (r) => r.transactionRef },
        { header: "Receipt on file", value: (r) => (r.receiptFileKey ? "Yes" : "No") },
        { header: "Source", value: (r) => (r.source === "PAYMENT" ? "Member payment" : "Recorded") },
        { header: "Recorded by", value: (r) => r.recordedBy },
      ];

      return toCsv(rows, columns);
    },
  },
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ report: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { report } = await params;
  const definition = REPORTS[report];

  if (!definition) {
    return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  }

  if (!user.permissions.has(definition.permission)) {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }

  const csv = await definition.build(request);

  await writeAudit({
    userId: user.id,
    action: "EXPORT",
    entityType: "Report",
    entityLabel: definition.label,
    description: `${user.name} exported the ${definition.label} report as CSV`,
  });

  return csvResponse(report, csv);
}
