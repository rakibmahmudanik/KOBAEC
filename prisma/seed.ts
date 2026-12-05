/**
 * KOBAEC seed.
 *
 * Idempotent — safe to re-run. Two tiers:
 *
 *   Foundation  permission catalogue, system settings, super-admin, discussion
 *               categories, universities, visa articles. Always seeded.
 *
 *   Demo        a stand-in executive committee, a sample policy set and
 *               notices, and five sample member agencies with their owners,
 *               applications, meetings, votes, discussions and complaints.
 *               Only seeded when SEED_DEMO=true.
 *
 * The demo tier is opt-in because production now admits members solely through
 * the application and fee-verification flow. Re-running this against the live
 * database would otherwise resurrect five fictional agencies into the public
 * member directory.
 *
 *   npm run db:seed                 foundation only
 *   SEED_DEMO=true npm run db:seed  foundation + sample data
 */

import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

import { PERMISSIONS } from "../src/lib/permissions";
import { SETTING_DEFAULTS } from "../src/lib/settings";

const prisma = new PrismaClient();

const SUPER_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@kobaec.org";
const SUPER_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe!2026";

const SEED_DEMO = process.env.SEED_DEMO === "true";

async function main() {
  console.info(
    `Seeding KOBAEC platform… (${SEED_DEMO ? "foundation + demo data" : "foundation only"})\n`,
  );

  await seedPermissions();
  await seedSettings();
  const superAdmin = await seedSuperAdmin();
  await seedDiscussionCategories();
  await seedUniversities();
  await seedVisaArticles(superAdmin.id);

  if (SEED_DEMO) {
    // The real committee is appointed from the admin panel, and the real
    // policies and notices are written there; these are stand-ins.
    await seedExecutiveCommittee();
    const policyVersions = await seedPolicies(superAdmin.id);
    const agencies = await seedMemberAgencies();
    await seedPolicyAcceptances(agencies, policyVersions);
    await seedAnnouncements(superAdmin.id);
    await seedApplications();
    await seedMeetings(superAdmin.id, agencies);
    await seedVotes(superAdmin.id, agencies);
    await seedDiscussions(agencies);
    await seedComplaints(superAdmin.id, agencies);
  } else {
    console.info(
      "  Skipped the stand-in committee, sample policies and notices, and the\n" +
        "  sample agencies, applications, meetings, votes, discussions and\n" +
        "  complaints. Set SEED_DEMO=true to include them.",
    );
  }

  console.info("\nSeed complete.");
  console.info("─".repeat(60));
  console.info(`  Super admin : ${SUPER_ADMIN_EMAIL}`);
  console.info(`  Password    : ${SUPER_ADMIN_PASSWORD}`);
  console.info("  Change this password immediately after first sign-in.");
  console.info("─".repeat(60));
}

// ── Permissions ────────────────────────────────────────────────────────────

async function seedPermissions() {
  const entries = Object.entries(PERMISSIONS);
  for (const [key, meta] of entries) {
    await prisma.permission.upsert({
      where: { key },
      create: { key, module: meta.module, label: meta.label },
      update: { module: meta.module, label: meta.label },
    });
  }
  console.info(`  ✓ ${entries.length} permissions`);
}

// ── Settings ───────────────────────────────────────────────────────────────

async function seedSettings() {
  const groups: Record<string, string> = {
    org: "organization",
    membership: "membership",
    standing: "policy",
    features: "organization",
    security: "security",
    notifications: "email",
  };

  for (const [key, value] of Object.entries(SETTING_DEFAULTS)) {
    const prefix = key.split(".")[0];
    await prisma.systemSetting.upsert({
      where: { key },
      create: {
        key,
        value: value as Prisma.InputJsonValue,
        group: groups[prefix] ?? "organization",
        isPublic: prefix === "org",
      },
      update: {}, // never overwrite an operator's configured value
    });
  }
  console.info(`  ✓ ${Object.keys(SETTING_DEFAULTS).length} system settings`);
}

// ── Users ──────────────────────────────────────────────────────────────────

async function seedSuperAdmin() {
  const passwordHash = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 12);

  const user = await prisma.user.upsert({
    where: { email: SUPER_ADMIN_EMAIL },
    create: {
      email: SUPER_ADMIN_EMAIL,
      name: "KOBAEC Administrator",
      passwordHash,
      systemRole: "SUPER_ADMIN",
      status: "ACTIVE",
      emailVerified: new Date(),
    },
    update: { systemRole: "SUPER_ADMIN", status: "ACTIVE" },
  });

  console.info(`  ✓ super admin (${SUPER_ADMIN_EMAIL})`);
  return user;
}

const EXECUTIVES = [
  {
    position: "PRESIDENT" as const,
    name: "Md. Rafiqul Islam",
    email: "president@kobaec.org",
    photoUrl: "/committee/president.webp",
    order: 1,
  },
  {
    position: "VICE_PRESIDENT" as const,
    name: "Kamrul Islam",
    email: "vp@kobaec.org",
    photoUrl: "/committee/vice-president.webp",
    order: 2,
  },
  {
    position: "GENERAL_SECRETARY" as const,
    name: "Shahriar Kabir",
    email: "secretary@kobaec.org",
    photoUrl: "/committee/general-secretary.webp",
    order: 3,
  },
  {
    position: "JOINT_SECRETARY" as const,
    name: "Tanvir Ahmed",
    email: "joint-secretary@kobaec.org",
    photoUrl: "/committee/joint-secretary.webp",
    order: 4,
  },
  {
    position: "TREASURER" as const,
    name: "Mahmudul Hasan",
    email: "treasurer@kobaec.org",
    photoUrl: "/committee/treasurer.webp",
    order: 5,
  },
];

async function seedExecutiveCommittee() {
  const passwordHash = await bcrypt.hash("ChangeMe!2026", 12);
  const termStart = new Date(new Date().getFullYear(), 0, 1);

  for (const exec of EXECUTIVES) {
    const user = await prisma.user.upsert({
      where: { email: exec.email },
      create: {
        email: exec.email,
        name: exec.name,
        passwordHash,
        systemRole: "EXECUTIVE",
        status: "ACTIVE",
        emailVerified: new Date(),
      },
      update: { systemRole: "EXECUTIVE" },
    });

    const existing = await prisma.executivePosition.findFirst({
      where: { userId: user.id, position: exec.position, deletedAt: null },
    });

    if (!existing) {
      await prisma.executivePosition.create({
        data: {
          userId: user.id,
          position: exec.position,
          termStart,
          isActive: true,
          displayOrder: exec.order,
          photoUrl: exec.photoUrl,
        },
      });
    } else if (!existing.photoUrl) {
      await prisma.executivePosition.update({
        where: { id: existing.id },
        data: { photoUrl: exec.photoUrl },
      });
    }
  }
  console.info(`  ✓ ${EXECUTIVES.length} executive committee members`);
}

// ── Discussion categories ──────────────────────────────────────────────────

const DISCUSSION_CATEGORIES = [
  { slug: "visa", name: "Visa", description: "D-2, D-4, issuance numbers and consular process" },
  { slug: "immigration", name: "Immigration", description: "Arrival, ARC, extension and status change" },
  { slug: "universities", name: "Universities", description: "Programmes, intakes and partner institutions" },
  { slug: "embassy", name: "Embassy", description: "Embassy procedures, appointments and notices" },
  { slug: "student-issues", name: "Student issues", description: "Case discussion and student welfare" },
  { slug: "agency-operations", name: "Agency operations", description: "Day-to-day operational practice" },
  { slug: "policies", name: "Policies", description: "Discussion of KOBAEC standards and proposals" },
  { slug: "general", name: "General", description: "Anything else relevant to the membership" },
];

async function seedDiscussionCategories() {
  for (const [i, cat] of DISCUSSION_CATEGORIES.entries()) {
    await prisma.discussionCategory.upsert({
      where: { slug: cat.slug },
      create: { ...cat, displayOrder: i },
      update: { name: cat.name, description: cat.description },
    });
  }
  console.info(`  ✓ ${DISCUSSION_CATEGORIES.length} discussion categories`);
}

// ── Policies ───────────────────────────────────────────────────────────────

const POLICIES = [
  {
    slug: "code-of-conduct",
    title: "Code of Conduct",
    category: "CODE_OF_CONDUCT" as const,
    summary:
      "The baseline ethical and professional standards every KOBAEC member agency must observe.",
    isPublic: true,
    requiresAcknowledgement: true,
    content: `## 1. Purpose

This Code establishes the minimum standards of professional and ethical conduct required of every KOBAEC member agency, its owners, and its staff.

## 2. Honesty in representation

Member agencies must not misrepresent, directly or by implication:

- The likelihood of admission to any university or programme.
- The likelihood of a visa being granted.
- Their relationship with any university, the Embassy of the Republic of Korea, or any government body.
- Fees, refund terms, or the services included in a fee.

## 3. Duty to the student

A member agency acts in the interest of the student it represents. Where the agency's commercial interest conflicts with the student's interest, the student's interest prevails.

Agencies must:

- Explain all costs in writing before receiving any payment.
- Issue a receipt for every payment received.
- Retain and return original student documents on request without condition.

## 4. Document integrity

No member agency may create, alter, procure, or knowingly submit a falsified document. This includes academic records, bank statements, employment letters, and language test results. Breach of this clause is grounds for immediate termination of membership.

## 5. Conduct between members

Members must not:

- Solicit a student known to be under active representation by another member agency.
- Make disparaging factual claims about another member without evidence.
- Misuse information obtained through KOBAEC channels for competitive advantage.

## 6. Cooperation with KOBAEC

Members must respond to KOBAEC correspondence regarding complaints or compliance within fourteen days, and must provide requested records relevant to an investigation.

## 7. Enforcement

Breach of this Code is handled under the KOBAEC Disciplinary Policy. Sanctions range from a written notice to termination of membership.`,
  },
  {
    slug: "student-recruitment-policy",
    title: "Student Recruitment Policy",
    category: "STUDENT_RECRUITMENT" as const,
    summary:
      "Standards governing how member agencies recruit, counsel and represent students.",
    isPublic: true,
    requiresAcknowledgement: true,
    content: `## 1. Scope

This policy governs all recruitment activity conducted by member agencies in relation to study in the Republic of Korea.

## 2. Counselling standards

Before accepting a student, the agency must assess and record:

- Academic eligibility against the target programme's published requirements.
- Language readiness (TOPIK or English) relative to programme requirements.
- Financial capacity to meet tuition and living costs.
- Study gap and its acceptability to the target institution.

A student who does not meet published requirements must be told so in writing.

## 3. Written service agreement

Every student engagement requires a written agreement covering the scope of services, total fees, the refund schedule, and the responsibilities of both parties. A copy must be given to the student.

## 4. Fees and payments

- All fees must be received into the agency's business account and receipted.
- No fee may be charged for a service the agency cannot lawfully provide.
- Fees represented as university or government charges must equal the actual amount payable.

## 5. Prohibited practices

- Guaranteeing admission or a visa outcome.
- Submitting an application without the student's informed consent.
- Retaining a student's passport other than for a specific, time-limited processing purpose.
- Paying or receiving an inducement to divert a student from another member agency.

## 6. Records

Member agencies must retain student files for a minimum of three years and produce them on KOBAEC request during an investigation.`,
  },
  {
    slug: "advertisement-policy",
    title: "Advertisement Policy",
    category: "ADVERTISEMENT" as const,
    summary:
      "Rules for advertising, social media and public claims made by member agencies.",
    isPublic: true,
    requiresAcknowledgement: true,
    content: `## 1. Truthful advertising

All advertising must be accurate, verifiable and not misleading by statement, omission or implication.

## 2. Prohibited claims

Member agencies must not advertise:

- "Guaranteed visa", "100% visa success", or any equivalent phrasing.
- Success rates that cannot be substantiated with records.
- Official partnership with a university or government body that does not exist in writing.
- Endorsement by KOBAEC of any specific outcome.

## 3. Use of the KOBAEC name and mark

Members in good standing may state their membership and display the KOBAEC member mark. The membership ID must accompany the mark. Suspended or terminated members must remove all KOBAEC branding within seven days.

## 4. Student testimonials

Testimonials must be genuine, attributable, and used with the student's written consent. Stock imagery must not be presented as the agency's own students or premises.

## 5. Pricing in advertising

Advertised prices must be inclusive and state clearly what is excluded. "Starting from" pricing must reflect a service actually available at that price.

## 6. Enforcement

KOBAEC may require withdrawal of any advertisement breaching this policy within 48 hours of notice.`,
  },
  {
    slug: "complaint-policy",
    title: "Complaint Policy",
    category: "COMPLAINT" as const,
    summary:
      "How complaints against member agencies are received, investigated and decided.",
    isPublic: true,
    requiresAcknowledgement: false,
    content: `## 1. Who may complain

A complaint may be submitted by a student, a parent or guardian, another member agency, a university, or KOBAEC itself.

## 2. Submission

Complaints are submitted through the KOBAEC platform or in writing to the secretariat, and must include the agency concerned, a description of the events, the dates involved, and any supporting evidence.

## 3. Process

1. **Acknowledgement** — within five working days.
2. **Preliminary review** — the secretariat determines whether the complaint falls within KOBAEC's scope.
3. **Response** — the agency complained of is given the substance of the complaint and fourteen days to respond.
4. **Investigation** — evidence is gathered from both parties.
5. **Hearing** — where facts are disputed, both parties may be heard by the executive committee.
6. **Decision** — issued in writing with reasons.

## 4. Confidentiality

Complaint material is restricted to the parties and authorised handlers. Complainant identity is disclosed to the respondent only where necessary for a fair response.

## 5. Outcomes

A complaint may be dismissed, resolved by agreement, or upheld. An upheld complaint may result in disciplinary action under the Disciplinary Policy.

## 6. Appeal

The agency may appeal a decision within the period stated in the decision notice.`,
  },
  {
    slug: "disciplinary-policy",
    title: "Disciplinary Policy",
    category: "DISCIPLINARY" as const,
    summary:
      "The sanctions available to KOBAEC and the process by which they are applied.",
    isPublic: true,
    requiresAcknowledgement: false,
    content: `## 1. Sanctions

In ascending order of severity:

1. **Notice** — a formal record that conduct fell below standard.
2. **First warning** — recorded on the member's permanent file.
3. **Final warning** — any further breach may result in suspension or termination.
4. **Temporary suspension** — membership rights suspended for a stated period. The public directory and verification page reflect the suspension.
5. **Termination** — membership ends. The agency is removed from the directory and must cease all use of KOBAEC branding.

## 2. Aggravating factors

- Document fraud or falsification.
- Financial harm to a student.
- Repetition of previously sanctioned conduct.
- Failure to cooperate with an investigation.

## 3. Immediate suspension

Where there is credible evidence of document fraud or of conduct causing ongoing harm, the executive committee may suspend a member pending investigation.

## 4. Record retention

Disciplinary records are permanent and are not deleted when the underlying complaint is closed.

## 5. Appeals

An appeal must be submitted within the deadline stated in the decision, on the grounds of procedural unfairness, new evidence, or disproportionate sanction.`,
  },
  {
    slug: "document-ethics-policy",
    title: "Document Ethics Policy",
    category: "DOCUMENT_ETHICS" as const,
    summary:
      "Absolute standards on the handling, preparation and submission of student documents.",
    isPublic: false,
    requiresAcknowledgement: true,
    content: `## 1. Zero tolerance

No member agency, owner or staff member may create, alter, procure, or knowingly submit a false or misleading document to any university, the Embassy of the Republic of Korea, immigration authorities, or any other body.

This includes but is not limited to academic transcripts and certificates, bank statements and financial proofs, employment or experience letters, language test results, and family or relationship documents.

## 2. Verification duty

Before submission the agency must take reasonable steps to satisfy itself that documents are genuine, including checking issuing-institution details and comparing against originals.

## 3. Handling of originals

Original documents remain the property of the student. They must be stored securely, logged, and returned on request without condition or fee.

## 4. Data protection

Student personal data may be used only for the purposes agreed with the student, must not be shared with third parties without consent, and must be securely destroyed when no longer required.

## 5. Consequence

Breach of clause 1 is grounds for immediate suspension and, on confirmation, termination of membership. KOBAEC may notify affected universities and authorities.`,
  },
];

async function seedPolicies(authorId: string) {
  const versions: { id: string; requiresAcknowledgement: boolean }[] = [];
  const now = new Date();

  for (const [i, def] of POLICIES.entries()) {
    const policy = await prisma.policy.upsert({
      where: { slug: def.slug },
      create: {
        slug: def.slug,
        title: def.title,
        category: def.category,
        summary: def.summary,
        isPublic: def.isPublic,
        displayOrder: i,
      },
      update: { title: def.title, summary: def.summary, isPublic: def.isPublic },
    });

    const existing = await prisma.policyVersion.findFirst({
      where: { policyId: policy.id, versionNumber: 1 },
    });

    const version =
      existing ??
      (await prisma.policyVersion.create({
        data: {
          policyId: policy.id,
          version: "1.0",
          versionNumber: 1,
          status: "PUBLISHED",
          content: def.content,
          changeSummary: "Founding version adopted by the executive committee.",
          requiresAcknowledgement: def.requiresAcknowledgement,
          publishedAt: now,
          effectiveAt: now,
          authorId,
        },
      }));

    versions.push({
      id: version.id,
      requiresAcknowledgement: def.requiresAcknowledgement,
    });
  }

  console.info(`  ✓ ${POLICIES.length} policies with published v1.0`);
  return versions;
}

// ── Member agencies ────────────────────────────────────────────────────────

const AGENCIES = [
  {
    name: "Hangeul Korean Language & Visa",
    legalName: "Hangeul Education Services Ltd.",
    city: "Dhaka",
    seq: 1,
    status: "ACTIVE" as const,
    ownerName: "Md. Kamrul Hasan",
    established: 2019,
    feePaid: true,
  },
  {
    name: "Seoul Pathway Consultancy",
    legalName: "Seoul Pathway Consultancy",
    city: "Dhaka",
    seq: 2,
    status: "ACTIVE" as const,
    ownerName: "Tasnim Rahman",
    established: 2020,
    feePaid: true,
  },
  {
    name: "Korea Study Bridge",
    legalName: "Korea Study Bridge Ltd.",
    city: "Chattogram",
    seq: 3,
    status: "ACTIVE" as const,
    ownerName: "Abdullah Al Mamun",
    established: 2018,
    feePaid: true,
  },
  {
    name: "Global Edu Link",
    legalName: "Global Edu Link Enterprise",
    city: "Sylhet",
    seq: 4,
    status: "ACTIVE" as const,
    ownerName: "Rezaul Karim",
    established: 2021,
    feePaid: false,
  },
  {
    name: "Dhaka Korea Education Centre",
    legalName: "Dhaka Korea Education Centre",
    city: "Dhaka",
    seq: 5,
    status: "SUSPENDED" as const,
    ownerName: "Shamima Nasrin",
    established: 2017,
    feePaid: true,
  },
];

async function seedMemberAgencies() {
  const year = new Date().getFullYear();
  const passwordHash = await bcrypt.hash("ChangeMe!2026", 12);
  const created: { id: string; status: string }[] = [];

  for (const def of AGENCIES) {
    const membershipId = `KOBAEC-${year}-${String(def.seq).padStart(3, "0")}`;
    const slug = def.name
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-");

    const existing = await prisma.agency.findUnique({ where: { membershipId } });
    if (existing) {
      created.push({ id: existing.id, status: existing.status });
      continue;
    }

    const memberSince = new Date(year - 1, (def.seq * 2) % 12, 15);
    const expiryDate = new Date(year + 1, 11, 31);
    const ownerEmail = `owner@${slug.slice(0, 20)}.com`;

    const agency = await prisma.agency.create({
      data: {
        membershipId,
        slug,
        name: def.name,
        legalName: def.legalName,
        yearEstablished: def.established,
        tradeLicenseNo: `TRAD/DHK/${100000 + def.seq}`,
        tinNumber: `${400000000 + def.seq * 137}`,
        officeAddress: `House ${10 + def.seq}, Road ${def.seq}, ${def.city}`,
        city: def.city,
        district: def.city,
        phone: `0171${String(1000000 + def.seq * 11111).slice(0, 7)}`,
        email: `info@${slug.slice(0, 20)}.com`,
        website: `https://${slug.slice(0, 20)}.com`,
        ownerName: def.ownerName,
        ownerPhone: `0181${String(2000000 + def.seq * 11111).slice(0, 7)}`,
        ownerEmail,
        status: def.status,
        standingStatus: def.status === "SUSPENDED" ? "SUSPENDED" : "GOOD_STANDING",
        memberSince,
        isPubliclyListed: true,
        publicBio: `${def.name} supports Bangladeshi students applying to Korean universities, covering programme selection, application processing and visa documentation.`,
        servicesOffered: ["University admission", "Visa processing", "TOPIK preparation"],
      },
    });

    const owner = await prisma.user.create({
      data: {
        email: ownerEmail,
        name: def.ownerName,
        passwordHash,
        phone: `0181${String(2000000 + def.seq * 11111).slice(0, 7)}`,
        systemRole: "AGENCY_OWNER",
        status: def.status === "SUSPENDED" ? "ACTIVE" : "ACTIVE",
        emailVerified: new Date(),
        agencyId: agency.id,
      },
    });

    await prisma.agency.update({
      where: { id: agency.id },
      data: { ownerId: owner.id },
    });

    await prisma.membership.create({
      data: {
        agencyId: agency.id,
        type: def.seq <= 2 ? "FOUNDING" : "GENERAL",
        status: def.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
        startDate: memberSince,
        expiryDate,
        feeAmount: 25000,
        currency: "BDT",
        feePaid: def.feePaid,
      },
    });

    // Required documents, so the standing engine has something real to check.
    for (const type of ["TRADE_LICENSE", "TIN_CERTIFICATE", "OWNER_NID"] as const) {
      await prisma.agencyDocument.create({
        data: {
          agencyId: agency.id,
          type,
          title: type.replace(/_/g, " ").toLowerCase(),
          fileKey: `seed/${agency.id}/${type.toLowerCase()}.pdf`,
          fileName: `${type.toLowerCase()}.pdf`,
          fileSize: 240_000,
          mimeType: "application/pdf",
          status: def.status === "SUSPENDED" ? "PENDING_REVIEW" : "VERIFIED",
          expiryDate: new Date(year + 1, 5, 30),
        },
      });
    }

    created.push({ id: agency.id, status: def.status });
  }

  console.info(`  ✓ ${AGENCIES.length} member agencies with owners and memberships`);
  return created;
}

async function seedPolicyAcceptances(
  agencies: { id: string; status: string }[],
  versions: { id: string; requiresAcknowledgement: boolean }[],
) {
  const required = versions.filter((v) => v.requiresAcknowledgement);
  let count = 0;

  for (const [i, agency] of agencies.entries()) {
    const owner = await prisma.user.findFirst({
      where: { agencyId: agency.id, systemRole: "AGENCY_OWNER" },
      select: { id: true },
    });
    if (!owner) continue;

    // The last two agencies leave one policy outstanding, so the "pending
    // acceptance" dashboards are not empty.
    const toAccept = i >= agencies.length - 2 ? required.slice(0, -1) : required;

    for (const version of toAccept) {
      const existing = await prisma.policyAcceptance.findUnique({
        where: {
          policyVersionId_agencyId: {
            policyVersionId: version.id,
            agencyId: agency.id,
          },
        },
      });
      if (existing) continue;

      await prisma.policyAcceptance.create({
        data: {
          policyVersionId: version.id,
          agencyId: agency.id,
          userId: owner.id,
          versionLabel: "1.0",
          ipAddress: "203.0.113.10",
        },
      });
      count += 1;
    }
  }

  console.info(`  ✓ ${count} policy acceptances`);
}

// ── Announcements ──────────────────────────────────────────────────────────

const ANNOUNCEMENTS = [
  {
    slug: "founding-policies-adopted",
    title: "Founding policy set adopted by the executive committee",
    summary:
      "The Code of Conduct, Student Recruitment Policy and Advertisement Policy are now in force. Member agencies must record acknowledgement.",
    priority: "IMPORTANT" as const,
    category: "POLICY" as const,
    isPublic: true,
    content:
      "The executive committee has adopted the founding KOBAEC policy set. All member agencies are required to review each policy and record acknowledgement through the member portal.\n\nPolicies requiring acknowledgement affect good-standing status. Agencies with outstanding acknowledgements will be contacted by the secretariat.",
  },
  {
    slug: "embassy-appointment-schedule-update",
    title: "Embassy appointment scheduling — updated procedure",
    summary:
      "The Embassy of the Republic of Korea has revised its appointment scheduling procedure. Agencies should review before submitting new applications.",
    priority: "URGENT" as const,
    category: "EMBASSY" as const,
    isPublic: true,
    content:
      "Appointment slots are now allocated through the revised online scheduling system. Agencies must ensure applicant details match passport records exactly; mismatches are resulting in cancelled appointments.\n\nMembers are reminded that no agency may represent to a student that KOBAEC can expedite an embassy appointment.",
  },
  {
    slug: "member-directory-now-live",
    title: "Public member directory and verification tool now live",
    summary:
      "Students, parents and universities can now verify KOBAEC membership by membership ID.",
    priority: "GENERAL" as const,
    category: "ORGANIZATION" as const,
    isPublic: true,
    content:
      "The public member directory and verification tool are now available on the KOBAEC website. Any member agency's status can be confirmed from its membership ID.\n\nMembers in good standing may display the KOBAEC member mark alongside their membership ID, subject to the Advertisement Policy.",
  },
];

async function seedAnnouncements(authorId: string) {
  const now = new Date();

  for (const [i, def] of ANNOUNCEMENTS.entries()) {
    await prisma.announcement.upsert({
      where: { slug: def.slug },
      create: {
        ...def,
        authorId,
        audienceScope: "ALL_MEMBERS",
        publishedAt: new Date(now.getTime() - i * 3 * 24 * 60 * 60 * 1000),
        isPinned: i === 0,
      },
      update: {},
    });
  }
  console.info(`  ✓ ${ANNOUNCEMENTS.length} announcements`);
}

// ── Pending applications ───────────────────────────────────────────────────

const PENDING_APPLICATIONS = [
  {
    agencyName: "Busan Education Partners",
    city: "Dhaka",
    owner: "Mahfuzur Rahman",
    status: "SUBMITTED" as const,
  },
  {
    agencyName: "K-Campus Consultancy",
    city: "Rajshahi",
    owner: "Sanjida Islam",
    status: "UNDER_REVIEW" as const,
  },
  {
    agencyName: "Incheon Study Solutions",
    city: "Khulna",
    owner: "Tanvir Ahmed",
    status: "DOCUMENTS_REQUIRED" as const,
  },
];

async function seedApplications() {
  const year = new Date().getFullYear();

  for (const [i, def] of PENDING_APPLICATIONS.entries()) {
    const referenceNumber = `APP-${year}-${String(i + 1).padStart(4, "0")}`;
    const existing = await prisma.membershipApplication.findUnique({
      where: { referenceNumber },
    });
    if (existing) continue;

    const slug = def.agencyName.toLowerCase().replace(/[^\w]+/g, "-");

    await prisma.membershipApplication.create({
      data: {
        referenceNumber,
        status: def.status,
        agencyName: def.agencyName,
        legalName: `${def.agencyName} Ltd.`,
        yearEstablished: 2022,
        tradeLicenseNo: `TRAD/DHK/${200000 + i}`,
        officeAddress: `House ${30 + i}, Road ${5 + i}, ${def.city}`,
        city: def.city,
        district: def.city,
        email: `info@${slug.slice(0, 20)}.com`,
        phone: `0173${String(3000000 + i * 11111).slice(0, 7)}`,
        ownerName: def.owner,
        ownerPhone: `0193${String(4000000 + i * 11111).slice(0, 7)}`,
        ownerEmail: `owner@${slug.slice(0, 20)}.com`,
        requestedType: "GENERAL",
        submittedAt: new Date(Date.now() - (i + 1) * 4 * 24 * 60 * 60 * 1000),
      },
    });
  }
  console.info(`  ✓ ${PENDING_APPLICATIONS.length} pending applications`);
}

// ── Meetings ───────────────────────────────────────────────────────────────

async function seedMeetings(organizerId: string, agencies: { id: string }[]) {
  const now = new Date();

  const definitions = [
    {
      title: "Annual General Meeting",
      type: "GENERAL" as const,
      offsetDays: 21,
      location: "KOBAEC Secretariat, Dhaka",
      agenda:
        "1. Opening and roll call\n2. President's address\n3. Treasurer's report\n4. Adoption of the Student Transfer Policy v2\n5. Executive committee update\n6. Any other business",
      description:
        "The annual general meeting of all KOBAEC member agencies. Attendance by the agency owner or a nominated representative is expected.",
    },
    {
      title: "Executive committee — monthly review",
      type: "EXECUTIVE" as const,
      offsetDays: 7,
      location: null,
      agenda:
        "1. Membership applications pending decision\n2. Complaints and disciplinary matters\n3. Policy review schedule\n4. Embassy liaison update",
      description: "Routine monthly review by the executive committee.",
    },
    {
      title: "Briefing: revised embassy appointment procedure",
      type: "EMERGENCY" as const,
      offsetDays: -14,
      location: null,
      agenda: "1. Summary of the procedural change\n2. Impact on pending applications\n3. Q&A",
      description:
        "Called at short notice following the embassy's revision of its appointment scheduling system.",
      completed: true,
    },
  ];

  for (const def of definitions) {
    const scheduledAt = new Date(now);
    scheduledAt.setDate(scheduledAt.getDate() + def.offsetDays);
    scheduledAt.setHours(15, 0, 0, 0);

    const existing = await prisma.meeting.findFirst({
      where: { title: def.title, deletedAt: null },
      select: { id: true },
    });
    if (existing) continue;

    const meeting = await prisma.meeting.create({
      data: {
        title: def.title,
        type: def.type,
        status: def.completed ? "COMPLETED" : "SCHEDULED",
        scheduledAt,
        location: def.location,
        onlineMeetingUrl: def.location ? null : "https://meet.google.com/kobaec-example",
        description: def.description,
        agenda: def.agenda,
        audienceScope: def.type === "EXECUTIVE" ? "EXECUTIVE_ONLY" : "ALL_MEMBERS",
        organizerId,
        ...(def.completed
          ? {
              minutes:
                "## Attendance\n\nQuorum was present.\n\n## Discussion\n\nThe secretariat summarised the embassy's revised appointment scheduling procedure and its effect on applications already in progress.\n\n## Outcome\n\nMembers were asked to verify applicant details against passport records before booking, and to report any cancelled appointments to the secretariat.",
              decisions:
                "- The secretariat will maintain a running note of embassy procedural changes in the Visa Knowledge Centre.\n- Members must report cancelled appointments within 48 hours.",
              minutesPublishedAt: new Date(scheduledAt.getTime() + 86_400_000),
            }
          : {}),
      },
    });

    // Invite the owners of every member agency.
    const owners = await prisma.user.findMany({
      where: {
        agencyId: { in: agencies.map((a) => a.id) },
        systemRole: "AGENCY_OWNER",
      },
      select: { id: true, agencyId: true },
    });

    await prisma.meetingAttendee.createMany({
      data: owners.map((owner, i) => ({
        meetingId: meeting.id,
        userId: owner.id,
        agencyId: owner.agencyId,
        // A realistic spread of responses, so attendance views are not empty.
        rsvp: def.completed
          ? i % 4 === 0
            ? ("ABSENT" as const)
            : ("ATTENDED" as const)
          : i % 3 === 0
            ? ("NO_RESPONSE" as const)
            : i % 3 === 1
              ? ("ATTENDING" as const)
              : ("MAYBE" as const),
        respondedAt: i % 3 === 0 && !def.completed ? null : new Date(),
      })),
      skipDuplicates: true,
    });
  }

  console.info(`  ✓ ${definitions.length} meetings with attendance`);
}

// ── Votes ──────────────────────────────────────────────────────────────────

async function seedVotes(createdById: string, agencies: { id: string }[]) {
  const existing = await prisma.vote.findFirst({
    where: { title: "Adoption of the Student Transfer Policy v2" },
    select: { id: true },
  });
  if (existing) {
    console.info("  ✓ votes (already seeded)");
    return;
  }

  const now = new Date();
  const endsAt = new Date(now);
  endsAt.setDate(endsAt.getDate() + 14);

  const vote = await prisma.vote.create({
    data: {
      title: "Adoption of the Student Transfer Policy v2",
      question:
        "Should KOBAEC adopt the Student Transfer Policy version 2, governing the transfer of students between member agencies?",
      description:
        "## Background\n\nVersion 2 introduces a written handover requirement and a 14-day notice period before a student may be transferred between member agencies.\n\n## Effect if adopted\n\nThe policy takes effect 30 days after adoption, and becomes binding on all member agencies.",
      type: "POLICY",
      status: "OPEN",
      startsAt: now,
      endsAt,
      isAnonymous: false,
      allowAbstain: true,
      resultVisibility: "AFTER_CLOSE",
      quorumPercent: 60,
      createdById,
    },
  });

  const optionRows = await Promise.all(
    ["Approve", "Reject", "Abstain"].map((label, i) =>
      prisma.voteOption.create({
        data: { voteId: vote.id, label, displayOrder: i },
      }),
    ),
  );

  await prisma.voteEligibility.createMany({
    data: agencies.map((a) => ({ voteId: vote.id, agencyId: a.id })),
  });

  // Two agencies have already voted, so participation is not a flat zero.
  const voters = agencies.slice(0, 2);
  for (const [i, agency] of voters.entries()) {
    const owner = await prisma.user.findFirst({
      where: { agencyId: agency.id, systemRole: "AGENCY_OWNER" },
      select: { id: true },
    });
    if (!owner) continue;

    await prisma.voteResponse.create({
      data: {
        voteId: vote.id,
        optionId: optionRows[i === 0 ? 0 : 0].id,
        agencyId: agency.id,
        userId: owner.id,
      },
    });
    await prisma.voteEligibility.update({
      where: { voteId_agencyId: { voteId: vote.id, agencyId: agency.id } },
      data: { hasVoted: true },
    });
  }

  console.info("  ✓ 1 open vote with partial turnout");
}

// ── Discussions ────────────────────────────────────────────────────────────

async function seedDiscussions(agencies: { id: string }[]) {
  const seedPosts = [
    {
      categorySlug: "visa",
      slug: "d4-financial-proof-2026-intake",
      title: "D-4 financial proof amount for the 2026 intake",
      body: "Has anyone had confirmation of the required bank balance for D-4 applications in the 2026 spring intake? We are seeing inconsistent figures quoted between institutions and want to advise students accurately before they arrange funds.",
    },
    {
      categorySlug: "universities",
      slug: "topik-waiver-practice-across-universities",
      title: "TOPIK waiver practice across universities",
      body: "Some universities appear to accept an internal language assessment in place of TOPIK for KLP entry, others do not. It would help to build a shared picture of which institutions are actually waiving it this cycle, and on what basis.",
    },
    {
      categorySlug: "agency-operations",
      slug: "record-retention-for-student-files",
      title: "Record retention for student files",
      body: "The Student Recruitment Policy requires student files to be retained for three years. For agencies keeping paper originals, how are you handling secure storage and the return of original documents on request?",
    },
  ];

  let created = 0;

  for (const [i, post] of seedPosts.entries()) {
    const existing = await prisma.discussion.findUnique({
      where: { slug: post.slug },
      select: { id: true },
    });
    if (existing) continue;

    const category = await prisma.discussionCategory.findUnique({
      where: { slug: post.categorySlug },
      select: { id: true },
    });
    if (!category) continue;

    const author = await prisma.user.findFirst({
      where: {
        agencyId: agencies[i % agencies.length]?.id,
        systemRole: "AGENCY_OWNER",
      },
      select: { id: true },
    });
    if (!author) continue;

    const createdAt = new Date(Date.now() - (i + 1) * 3 * 24 * 60 * 60 * 1000);

    await prisma.discussion.create({
      data: {
        categoryId: category.id,
        authorId: author.id,
        title: post.title,
        slug: post.slug,
        body: post.body,
        createdAt,
        lastReplyAt: createdAt,
        viewCount: 12 + i * 7,
      },
    });

    created += 1;
  }

  console.info(`  ✓ ${created} discussion posts`);
}

// ── Complaints and discipline ──────────────────────────────────────────────

async function seedComplaints(adminId: string, agencies: { id: string }[]) {
  if (agencies.length < 3) {
    console.info("  ✓ complaints (not enough agencies to seed)");
    return;
  }

  const year = new Date().getFullYear();

  // One complaint mid-investigation, one resolved with a sanction attached —
  // enough for the queue, the workflow panel and the appeal path to have
  // something real to render.
  const definitions = [
    {
      reference: `CMP-${year}-0001`,
      complainantIndex: 0,
      respondentIndex: 1,
      category: "STUDENT_POACHING" as const,
      severity: "HIGH" as const,
      status: "INVESTIGATION" as const,
      subject: "Student approached directly while under our representation",
      description:
        "A student who signed a written service agreement with us on 12 January was contacted directly by the respondent agency on 3 February and offered a lower processing fee to transfer. We hold the signed agreement and screenshots of the messages sent to the student.\n\nThe Student Recruitment Policy prohibits soliciting a student known to be under active representation by another member agency. The student has since transferred and we have not been reimbursed for the application work already completed.",
      resolution: null,
      assigned: true,
      daysAgo: 18,
    },
    {
      reference: `CMP-${year}-0002`,
      complainantIndex: 2,
      respondentIndex: 4,
      category: "FALSE_ADVERTISEMENT" as const,
      severity: "MEDIUM" as const,
      status: "RESOLVED" as const,
      subject: "Guaranteed visa claim in Facebook advertising",
      description:
        "The respondent agency ran a paid Facebook campaign between 2 and 9 March stating \"100% guaranteed D-2 visa or full refund\". Screenshots attached. The Advertisement Policy expressly prohibits guaranteed-visa claims, and the campaign named KOBAEC membership alongside the claim, which implicates the association.",
      resolution:
        "The complaint is upheld. The advertising breached clause 2 of the Advertisement Policy by making a guaranteed-outcome claim, and compounded the breach by displaying the KOBAEC member mark alongside it. The respondent withdrew the campaign within 48 hours of notice. A first warning has been issued and recorded on the member's file.",
      assigned: true,
      daysAgo: 45,
    },
  ];

  for (const def of definitions) {
    const existing = await prisma.complaint.findUnique({
      where: { referenceNumber: def.reference },
      select: { id: true },
    });
    if (existing) continue;

    const complainantAgencyId = agencies[def.complainantIndex]?.id;
    const respondentAgencyId = agencies[def.respondentIndex]?.id;
    if (!complainantAgencyId || !respondentAgencyId) continue;

    const filedBy = await prisma.user.findFirst({
      where: { agencyId: complainantAgencyId, systemRole: "AGENCY_OWNER" },
      select: { id: true, name: true },
    });
    if (!filedBy) continue;

    const createdAt = new Date(Date.now() - def.daysAgo * 24 * 60 * 60 * 1000);

    const complaint = await prisma.complaint.create({
      data: {
        referenceNumber: def.reference,
        complainantAgencyId,
        respondentAgencyId,
        filedById: filedBy.id,
        category: def.category,
        severity: def.severity,
        status: def.status,
        subject: def.subject,
        description: def.description,
        incidentDate: new Date(createdAt.getTime() - 10 * 24 * 60 * 60 * 1000),
        requestedResolution:
          "A ruling that the policy was breached, and reimbursement of the application work already completed.",
        isConfidential: true,
        assignedToId: def.assigned ? adminId : null,
        createdAt,
        ...(def.resolution
          ? { resolution: def.resolution, resolvedAt: new Date() }
          : {}),
      },
    });

    // A short but plausible case history.
    const updates: {
      note: string;
      isInternal: boolean;
      fromStatus?: "SUBMITTED" | "UNDER_REVIEW" | "INVESTIGATION" | "DECISION_PENDING";
      toStatus?: "SUBMITTED" | "UNDER_REVIEW" | "INVESTIGATION" | "DECISION_PENDING" | "RESOLVED";
      offsetDays: number;
    }[] = [
      {
        note: "Complaint filed.",
        isInternal: false,
        toStatus: "SUBMITTED",
        offsetDays: 0,
      },
      {
        note: "Acknowledged. Screening for scope under the Complaint Policy.",
        isInternal: false,
        fromStatus: "SUBMITTED",
        toStatus: "UNDER_REVIEW",
        offsetDays: 2,
      },
      {
        note: "Both parties are KOBAEC members and the conduct alleged falls squarely within the published standards. Proceeding.",
        isInternal: true,
        offsetDays: 3,
      },
      {
        note: "The substance of the complaint has been put to the respondent, who has fourteen days to reply.",
        isInternal: false,
        fromStatus: "UNDER_REVIEW",
        toStatus: "INVESTIGATION",
        offsetDays: 5,
      },
    ];

    if (def.status === "RESOLVED") {
      updates.push(
        {
          note: "Respondent confirms the campaign ran and has withdrawn it. Evidence gathering complete.",
          isInternal: false,
          fromStatus: "INVESTIGATION",
          toStatus: "DECISION_PENDING",
          offsetDays: 20,
        },
        {
          note: `Decision issued.\n\nDecision: ${def.resolution}`,
          isInternal: false,
          fromStatus: "DECISION_PENDING",
          toStatus: "RESOLVED",
          offsetDays: 30,
        },
      );
    }

    for (const update of updates) {
      await prisma.complaintUpdate.create({
        data: {
          complaintId: complaint.id,
          authorId: update.offsetDays === 0 ? filedBy.id : adminId,
          note: update.note,
          isInternal: update.isInternal,
          fromStatus: update.fromStatus,
          toStatus: update.toStatus,
          createdAt: new Date(
            createdAt.getTime() + update.offsetDays * 24 * 60 * 60 * 1000,
          ),
        },
      });
    }

    // The resolved complaint produced a sanction, which is what makes the
    // appeal path visible in the member portal.
    if (def.status === "RESOLVED") {
      const effectiveFrom = new Date();
      const appealDeadline = new Date(
        effectiveFrom.getTime() + 14 * 24 * 60 * 60 * 1000,
      );

      const advertisingPolicy = await prisma.policy.findUnique({
        where: { slug: "advertisement-policy" },
        select: { id: true },
      });

      await prisma.disciplinaryAction.create({
        data: {
          referenceNumber: `DA-${year}-0001`,
          agencyId: respondentAgencyId,
          complaintId: complaint.id,
          issuedById: adminId,
          type: "FIRST_WARNING",
          status: "ACTIVE",
          violation: "Guaranteed-visa claim in paid advertising",
          relatedPolicyId: advertisingPolicy?.id,
          description:
            "Between 2 and 9 March the agency ran paid social advertising stating \"100% guaranteed D-2 visa or full refund\", displayed alongside the KOBAEC member mark.\n\nClause 2 of the Advertisement Policy prohibits guaranteed-outcome claims. Clause 3 permits use of the member mark only by members in good standing and requires the membership ID to accompany it; neither condition was met.\n\nThe agency was given the substance of the complaint on 8 March and responded on 15 March, accepting that the campaign ran and confirming it had been withdrawn within 48 hours of notice. That cooperation is treated as mitigation.",
          decision:
            "A first warning is issued and recorded permanently on the agency's file. The agency must submit all paid advertising copy referencing KOBAEC membership to the secretariat for review for a period of six months. A further breach of the Advertisement Policy will be treated as aggravated by this warning.",
          effectiveFrom,
          appealDeadline,
        },
      });
    }
  }

  console.info(`  ✓ ${definitions.length} complaints with case history and one sanction`);
}

// ── Universities ───────────────────────────────────────────────────────────

const UNIVERSITIES = [
  {
    slug: "kyung-hee-university",
    name: "Kyung Hee University",
    koreanName: "경희대학교",
    city: "Seoul",
    website: "https://www.khu.ac.kr",
    partnerStatus: "OFFICIAL_PARTNER" as const,
    description:
      "One of the larger private universities in Seoul, with an established Korean language institute and a broad range of English-taught undergraduate programmes.",
    intakeMonths: ["March", "September"],
    applicationDeadline: "Approximately ten weeks before the intake month",
    tuitionRange: "KRW 3,800,000 – 5,200,000 per semester",
    visaType: "D-2 (degree), D-4 (language)",
    ieltsRequirement: "5.5 overall for English-taught undergraduate entry",
    topikRequirement: "Level 3 for Korean-taught degree entry; none for KLP",
    studyGapPolicy: "Up to 3 years for bachelor entry, up to 5 years for master's",
    requiredDocuments:
      "- Passport copy\n- Final academic transcript and certificate, apostilled\n- Bank statement showing the required balance held for at least one month\n- Study plan\n- Family relation certificate\n- Language test result where applicable",
    applicationInstructions:
      "1. Confirm the student meets the study-gap and language thresholds before collecting fees.\n2. Submit the online application through the university portal.\n3. Send apostilled documents by courier; the university does not accept scans for final admission.\n4. On admission, the university applies for the visa issuance number.\n5. Book the embassy appointment only once the issuance number is confirmed.",
    contactPerson: "International Admissions Office",
    contactEmail: "intladmission@khu.ac.kr",
    internalNotes:
      "Responsive within about a week. Strict on apostille — scanned copies are refused at final admission stage, which has caught out two members. Confirm courier tracking before telling a student their file is complete.",
    programs: [
      { name: "Korean Language Programme", level: "KLP" as const, durationMonths: 12, language: "Korean" },
      { name: "Business Administration", level: "BACHELOR" as const, durationMonths: 48, language: "English" },
      { name: "Hotel & Tourism Management", level: "BACHELOR" as const, durationMonths: 48, language: "English" },
      { name: "International Business", level: "MASTERS" as const, durationMonths: 24, language: "English" },
    ],
  },
  {
    slug: "pusan-national-university",
    name: "Pusan National University",
    koreanName: "부산대학교",
    city: "Busan",
    website: "https://www.pusan.ac.kr",
    partnerStatus: "APPLIED_THROUGH_AGENCY" as const,
    description:
      "A national university in Busan. Lower tuition than comparable Seoul institutions, with correspondingly stronger competition for scholarship places.",
    intakeMonths: ["March", "September"],
    applicationDeadline: "Twelve weeks before the intake month",
    tuitionRange: "KRW 2,100,000 – 3,400,000 per semester",
    visaType: "D-2",
    ieltsRequirement: "6.0 overall for English-taught programmes",
    topikRequirement: "Level 4 for Korean-taught degree entry",
    studyGapPolicy: "Maximum 2 years for bachelor entry — enforced strictly",
    requiredDocuments:
      "- Passport copy\n- Apostilled academic records\n- Proof of funds, minimum USD 20,000\n- Two academic recommendation letters\n- Statement of purpose",
    contactPerson: "Office of International Affairs",
    contactEmail: "oia@pusan.ac.kr",
    internalNotes:
      "Study gap enforced strictly at 2 years — do not submit borderline cases, they are refused and the application fee is not returned. Scholarship decisions run late; students should not be told to expect one.",
    programs: [
      { name: "Korean Language Programme", level: "KLP" as const, durationMonths: 12, language: "Korean" },
      { name: "Mechanical Engineering", level: "BACHELOR" as const, durationMonths: 48, language: "Korean" },
      { name: "Computer Science & Engineering", level: "MASTERS" as const, durationMonths: 24, language: "English" },
    ],
  },
  {
    slug: "sejong-cyber-university",
    name: "Sejong Cyber University",
    koreanName: "세종사이버대학교",
    city: "Seoul",
    website: null,
    partnerStatus: "BLACKLISTED" as const,
    description:
      "Online-delivery institution. Not eligible for a student visa, and previously misrepresented as visa-sponsoring by a non-member agency.",
    intakeMonths: [],
    visaType: "None — online study does not qualify for D-2 or D-4",
    studyGapPolicy: "Not applicable",
    internalNotes:
      "Blacklisted January 2026. Two members reported students being sold 'admission' here on the understanding it carried a visa. It does not. Any member placing a student here should be treated as a potential Code of Conduct breach.",
    programs: [],
  },
];

async function seedUniversities() {
  for (const def of UNIVERSITIES) {
    const existing = await prisma.university.findUnique({
      where: { slug: def.slug },
      select: { id: true },
    });
    if (existing) continue;

    const { programs, ...universityData } = def;

    const university = await prisma.university.create({
      data: {
        ...universityData,
        website: universityData.website ?? null,
        applicationDeadline: universityData.applicationDeadline ?? null,
        tuitionRange: universityData.tuitionRange ?? null,
        ieltsRequirement: universityData.ieltsRequirement ?? null,
        topikRequirement: universityData.topikRequirement ?? null,
        requiredDocuments: universityData.requiredDocuments ?? null,
        applicationInstructions: universityData.applicationInstructions ?? null,
        contactPerson: universityData.contactPerson ?? null,
        contactEmail: universityData.contactEmail ?? null,
      },
    });

    for (const program of programs) {
      await prisma.universityProgram.create({
        data: { ...program, universityId: university.id },
      });
    }
  }

  console.info(`  ✓ ${UNIVERSITIES.length} universities with programmes`);
}

// ── Visa knowledge ─────────────────────────────────────────────────────────

const VISA_ARTICLES = [
  {
    slug: "d4-visa-financial-proof",
    title: "D-4 visa: financial proof requirement",
    category: "D4_VISA" as const,
    isPinned: true,
    summary:
      "The bank balance a D-4 applicant must show, how long it must be held, and the documents the embassy accepts as proof.",
    content:
      "## Required balance\n\nApplicants must show a minimum balance equivalent to **USD 10,000** for a one-year language programme. Institutions may set a higher figure; the embassy applies whichever is greater.\n\n## Holding period\n\nThe balance must have been held for at least **one month** before the statement is issued. A balance deposited days before the statement date is the single most common cause of refusal on financial grounds.\n\n## Accepted documents\n\n- Bank statement covering the full holding period, on bank letterhead, stamped and signed\n- Bank solvency certificate issued within the last 30 days\n- Where the sponsor is not the applicant: family relation certificate plus the sponsor's income documents\n\n## What is not accepted\n\n- Mobile-banking screenshots\n- Statements without a bank stamp\n- Fixed deposits maturing after the intended travel date\n\n## Member obligation\n\nUnder the Document Ethics Policy, a member agency must not submit a statement it has reason to believe was arranged solely to satisfy this requirement. Advising a student to borrow a balance for the holding period and return it afterwards is a breach.",
  },
  {
    slug: "visa-issuance-number-process",
    title: "Visa issuance number: how the process actually runs",
    category: "VISA_ISSUANCE_NUMBER" as const,
    isPinned: true,
    summary:
      "The certificate the institution obtains before the student applies, and why booking an embassy appointment before it exists wastes the slot.",
    content:
      "## What it is\n\nThe Certificate of Confirmation of Visa Issuance is obtained by the **institution** from the local immigration office in Korea, not by the student and not by the agency. It confirms immigration has pre-approved the applicant.\n\n## Sequence\n\n1. Student receives the letter of admission.\n2. Institution submits the issuance-number application to immigration.\n3. Immigration issues the certificate — typically two to four weeks.\n4. The institution passes the issuance number to the student.\n5. **Only then** does the student book an embassy appointment.\n\n## The common failure\n\nBooking the embassy appointment at step 1 rather than step 4. Appointment slots are scarce; arriving without an issuance number means the appointment is wasted and the next available slot may fall after the intake.\n\n## Member obligation\n\nDo not tell a student their visa is 'in process' when only the admission has been issued. That is a misrepresentation under the Code of Conduct.",
  },
  {
    slug: "part-time-work-permission",
    title: "Part-time work: permission, limits and conditions",
    category: "PART_TIME_WORK" as const,
    isPinned: false,
    summary:
      "When a student may work, how many hours, and what a member agency must not promise about earnings.",
    content:
      "## Permission is required\n\nWorking without an S-3 permit endorsement is a status violation and can result in deportation. Permission is applied for **after** arrival, through the institution.\n\n## Eligibility\n\n- D-4 (language): after **six months** of study, subject to attendance above 90%\n- D-2 (degree): from the first semester, subject to academic standing\n\n## Hour limits\n\n- Term time: 20 hours per week for D-4, 25 hours for D-2 undergraduate\n- Vacation: unrestricted for most categories\n- TOPIK level affects the permitted hours; higher levels permit more\n\n## What members must not do\n\nThe Advertisement Policy prohibits presenting part-time earnings as a means of funding study. Do not quote monthly earning figures in counselling or advertising. A student who arrives expecting to cover tuition from part-time work is a student who will not complete the programme.",
  },
  {
    slug: "alien-registration-after-arrival",
    title: "Alien registration and reporting after arrival",
    category: "IMMIGRATION" as const,
    isPinned: false,
    summary:
      "The steps a student must complete within 90 days of arrival, and the reporting obligations that follow.",
    content:
      "## Within 90 days of arrival\n\nApply for the Alien Registration Card at the immigration office covering the institution's address. Most institutions run a group application; students should use it.\n\n## Required at application\n\n- Passport and a copy of the visa page\n- One colour photograph, 3.5 × 4.5 cm\n- Certificate of enrolment from the institution\n- Proof of residence — dormitory contract or lease\n- Application fee\n\n## Ongoing obligations\n\n- **Address change**: report within 14 days\n- **Change of institution**: report within 15 days\n- **Passport renewal**: report the new number\n\n## Why this matters to members\n\nA student who misses the 90-day window can be fined and, in serious cases, has their status cancelled. A member agency that took a fee for 'post-arrival support' and did not brief the student on this has not delivered the service it charged for.",
  },
];

async function seedVisaArticles(authorId: string) {
  const now = new Date();

  for (const [i, def] of VISA_ARTICLES.entries()) {
    const existing = await prisma.visaArticle.findUnique({
      where: { slug: def.slug },
      select: { id: true },
    });
    if (existing) continue;

    await prisma.visaArticle.create({
      data: {
        ...def,
        isPublished: true,
        publishedAt: new Date(now.getTime() - i * 5 * 24 * 60 * 60 * 1000),
        viewCount: 40 - i * 7,
        authorId,
      },
    });
  }

  console.info(`  ✓ ${VISA_ARTICLES.length} visa knowledge articles`);
}

main()
  .catch((error) => {
    console.error("\nSeed failed:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
