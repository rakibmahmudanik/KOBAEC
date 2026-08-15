# KOBAEC Platform

Association management platform for **KOBAEC** — the Korea–Bangladesh Association of
Education Consultancies. Public website, member portal, administration back office,
policy and compliance system in one Next.js application.

---

## Quick start

```bash
# 1. Install
npm install

# 2. Configure — copy and fill in
cp .env.example .env

# 3. Create the schema (Neon or any Postgres)
npm run db:push        # or: npm run db:migrate  for a versioned migration

# 4. Seed permissions, settings, policies and sample data
npm run db:seed

# 5. Run
npm run dev            # http://localhost:3000
```

The seed prints the super-admin credentials. **Change the password immediately after
first sign-in.**

### Minimum environment

| Variable       | Required | Notes                                                  |
| -------------- | -------- | ------------------------------------------------------ |
| `DATABASE_URL` | yes      | Neon pooled connection string                          |
| `DIRECT_URL`   | yes      | Neon direct connection — `prisma migrate` needs it     |
| `AUTH_SECRET`  | yes      | `openssl rand -base64 32`                              |
| `STORAGE_DRIVER` | no     | `local` (default, writes to `./storage`) or `s3`       |
| `EMAIL_DRIVER` | no       | `console` (default, logs to terminal) or `resend`      |

Everything else has a working default. See [.env.example](.env.example).

---

## Architecture

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Prisma ·
PostgreSQL (Neon) · Auth.js v5 · S3-compatible storage · Resend

**Why this shape**

- **One application, not a split API + SPA.** Server Components read the database
  directly, so a member list is one round trip rather than a fetch waterfall. Server
  Actions handle mutations; there is no separate API surface to secure twice. REST/GraphQL
  can be added later for a mobile client without restructuring anything.
- **Authorisation on the server, always.** `middleware.ts` only splits authenticated from
  anonymous — it runs on the edge and cannot reach the database. Every real permission
  check happens in `src/lib/session.ts`, which loads the user's resolved permission set
  from Postgres on each render.
- **Append-only where the law cares.** Policy acceptances, audit entries and disciplinary
  records are written once and never updated. Policy *versions* are immutable: a change
  publishes a new version and archives the old one, so the exact text an agency accepted
  remains resolvable years later.

### Directory layout

```
prisma/
  schema.prisma          Full data model, all four phases
  seed.ts                Permissions, settings, policies, sample membership

src/
  app/
    (public)/            Marketing site — home, about, members, verify, apply, news, policies
    (auth)/              Login, password reset, email verification
    portal/              Member agency portal
    admin/               KOBAEC back office
    api/
      auth/              Auth.js route handlers
      files/[...key]/    Authenticated, audited file download proxy
      notifications/

  actions/               Server Actions — the only mutation path
    applications.ts      Public intake + status lookup
    members.ts           Application decisions, suspension, termination, standing override
    policies.ts          Version publishing, member acknowledgement
    content.ts           Policy and announcement authoring
    agency.ts            Agency self-service profile
    auth.ts              Sign-in, password reset, email verification
    two-factor.ts        TOTP enrolment, backup codes, admin reset
    messages.ts          Conversations, replies, archiving
    discussions.ts       Forum posts, comments, moderation
    meetings.ts          Scheduling, RSVP, minutes, status changes
    votes.ts             Vote creation, ballots, tallying
    renewal.ts           Renewal submission, verification, reminders, expiry
    complaints.ts        Filing, case notes, workflow transitions, assignment
    disciplinary.ts      Sanctions, appeals, automatic expiry of suspensions
    universities.ts      University and programme records, documents
    visa.ts              Visa knowledge articles
    students.ts          Student register, duplicate detection, conflict resolution
    settings.ts

  lib/
    session.ts           getCurrentUser, requirePermission, ownership checks
    permissions.ts       Permission catalogue + role matrix + resolution order
    good-standing.ts     Compliance engine
    audit.ts             Append-only audit writer
    storage.ts           Upload validation + S3/local drivers
    email.ts             Templates + console/Resend drivers
    notifications.ts     In-app + email fan-out, audience resolution
    identifiers.ts       Membership IDs, reference numbers, certificate serials
    settings.ts          Typed system settings with cache
    rate-limit.ts        Database-backed fixed-window limiter
    csv.ts               CSV generation with formula-injection guards
    complaint-access.ts  Complaint visibility rules and workflow transitions
    visa-categories.ts   Visa category catalogue (kept out of the server module)
    validations.ts       Zod schemas — the real input boundary

  components/
    ui/                  Primitives (button, card, input, table, dialog, tabs…)
    shared/              PageHeader, DataTable, StatusBadge, StatsCard, FileUploader…
    layout/              Sidebar, Topbar, public header/footer, brand mark
```

---

## Roles and permissions

Five system roles, with fine-grained permission keys layered on top.

| Role            | Scope                                                              |
| --------------- | ------------------------------------------------------------------ |
| `SUPER_ADMIN`   | Everything. Cannot be restricted.                                   |
| `ADMIN`         | Back office; individual permissions assignable by the super admin.  |
| `EXECUTIVE`     | Committee member; extra permissions attach to the position held.    |
| `AGENCY_OWNER`  | One per member agency. The only account that can bind the agency.   |
| `AGENCY_STAFF`  | Created by the owner, scoped to that agency.                        |

**Resolution order** (`resolvePermissions` in `src/lib/permissions.ts`):

1. `SUPER_ADMIN` → all permissions, short-circuit.
2. Role baseline from `ROLE_BASELINE`.
3. Executive-position grants (additive).
4. Per-user grants — `granted: true` adds, `granted: false` denies.
5. **Explicit denies always beat allows.**

Agency-scoped permissions additionally require an ownership check. Holding
`agency.staff.manage` only ever applies to the caller's own agency — see
`canAccessAgency` in `src/lib/session.ts`. Never trust a permission key alone.

---

## Good-standing engine

`src/lib/good-standing.ts` evaluates six checks:

| Check                | Condition                                                     |
| -------------------- | ------------------------------------------------------------- |
| `MEMBERSHIP_ACTIVE`  | An active, unexpired membership term exists                    |
| `FEE_PAID`           | The current term's fee is settled                              |
| `DOCUMENTS_VALID`    | Trade licence, TIN certificate and owner NID verified, unexpired |
| `POLICIES_ACCEPTED`  | Every published version requiring acknowledgement is accepted  |
| `NOT_SUSPENDED`      | Agency is not suspended or terminated                          |
| `NO_CRITICAL_ACTION` | No active suspension or termination disciplinary action        |

Individual checks can be switched off in **Admin → Settings → Good standing**. Results are
recomputed rather than cached as a boolean, and every evaluation writes a
`ComplianceSnapshot` so the history is auditable. Admins may pin a status
(`standingOverride`), in which case the engine records what it *would* have said but
leaves the stored value alone.

---

## Security

- **Passwords** — bcrypt, cost 12. Minimum 10 characters with mixed case and a digit.
- **Two-factor** — TOTP with ten single-use backup codes. Enrolment at `/account`; the
  secret is stored but 2FA stays off until a valid code proves the app works, so an
  abandoned setup locks nobody out. Mandatory for admin and executive roles (they cannot
  disable it themselves); a super admin can reset a lost device, and that reset is audited.
- **Rate limiting** — database-backed, so it holds across serverless instances. 8 sign-in
  attempts per email per 15 minutes; 5 applications per IP per hour.
- **No user enumeration** — unknown email and wrong password return the identical error;
  password reset always reports success.
- **File access** — uploads are never publicly addressable. `/api/files/[...key]` resolves
  the key back to its owning record, re-checks authorisation, and audits the download.
  Complaint and disciplinary evidence is restricted to the parties and assigned handlers.
- **Upload validation** — size, MIME type *and* extension must agree; server-side, always.
- **Audit log** — append-only. No interface edits or deletes it; grant the production
  database role `INSERT`/`SELECT` only on `audit_logs`. Ballot *choices* are deliberately
  excluded from audit descriptions — the log is widely readable, the ballot is not.
- **CSV export** — cells starting with `=`, `+`, `-` or `@` are tab-prefixed so spreadsheet
  software treats them as text rather than executing them. Every export is audited.
- **Sessions** — 8-hour JWT, refreshed every 30 minutes; role and status are re-read from
  the database on refresh so a suspension takes effect without waiting for expiry.
- **Headers** — `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, restrictive
  permissions policy (`next.config.ts`).
- **No `dangerouslySetInnerHTML`** anywhere. Policy and announcement text is parsed from a
  small Markdown subset and rendered as React nodes.

---

## Delivery phases

**Phase 1 — shipped**
Authentication · public website · membership application and review · member management ·
admin and member dashboards · public directory · verification (with QR) · policies with
version control and acknowledgement · announcements with read receipts · document library ·
compliance engine · audit log · notifications · reports · settings

**Phase 2 — shipped**
Two-factor enrolment (TOTP + backup codes) · private messaging with attachments ·
discussion forum with threaded replies and moderation · meetings with RSVP, attendance
and minutes · voting with anonymous ballots and quorum · membership renewal and payment
verification · CSV export across five reports

**Phase 3 — shipped**
Complaints with a nine-state workflow and role-scoped confidentiality · evidence with
audited downloads · internal case notes · disciplinary sanctions that cascade to agency
status, directory and verification · appeals with defined grounds and committee decisions ·
automatic expiry of served suspensions

**Phase 4 — shipped**
University database with programmes, entry requirements and admin-only internal notes ·
visa knowledge centre with category coverage tracking and urgent-change notifications ·
student register with passport-based duplicate detection that never reveals the holding
agency · secretariat conflict mediation

All four phases are built. The student register ships switched off behind the
`features.studentRegistration` setting — an association should adopt a shared student
register by decision, not by default.

Module-specific rules:
[docs/COMPLIANCE.md](docs/COMPLIANCE.md) — complaint visibility, sanctions, appeals.
[docs/STUDENT-REGISTER.md](docs/STUDENT-REGISTER.md) — duplicate detection and its
confidentiality constraint.

---

## Business rules enforced in code

1. Only approved agencies become active members — `decideApplication`.
2. Membership IDs are unique and sequential per year — `generateMembershipId`.
3. Suspension narrows portal access and is shown publicly within one request.
4. Terminated members lose portal access; their accounts are disabled.
5. Every acceptance records the exact policy version, user, timestamp and IP.
6. Old policy versions are archived, never overwritten.
7. Disciplinary records survive closure of the originating complaint.
8. Administrative actions are written to the audit log.
9. Members see only what their role permits; agency data is ownership-checked.
10. Agency staff cannot accept policies, edit the agency profile, or reach settings.
11. One ballot per agency, cast by the owner, enforced by a unique index — not just a read.
12. Vote electorates are frozen at creation so quorum has a stable denominator.
13. Anonymous ballots store no voter link at all; turnout is tracked separately.
14. Renewal terms start when the old term ends, so renewing early never shortens it.
15. A submitted renewal is not active until KOBAEC verifies the payment.
16. Complaint access is decided in one place and applied in the database query.
17. Complaint severity is inferred from category, not chosen by the complainant.
18. Suspension and termination cascade to agency, membership, accounts and directory in
    one transaction.
19. Disciplinary records are never deleted; overturned means overturned, not erased.
20. Lodging an appeal does not suspend the sanction under appeal.
21. Audit entries record that a complaint was filed and that a ballot was cast — never
    the allegation text or the vote choice.
22. University internal notes are excluded from the member query, not hidden in the UI.
23. A duplicate student registration warns the second agency without ever naming the first.
24. The student register is feature-gated and re-checks the gate server-side.

---

## Commands

```bash
npm run dev          # development server
npm run build        # production build (runs prisma generate first)
npm run typecheck    # tsc --noEmit
npm run lint
npm run db:push      # push schema without a migration (development)
npm run db:migrate   # create and apply a migration
npm run db:studio    # Prisma Studio
npm run db:seed
```

---

## Deploying to Vercel

1. Push to a Git repository and import it in Vercel.
2. Set `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_URL`.
3. For file storage set `STORAGE_DRIVER=s3` with the Cloudflare R2 (or S3) credentials —
   the local driver writes to disk and will not persist on Vercel.
4. For email set `EMAIL_DRIVER=resend` and `RESEND_API_KEY`.
5. Run `npm run db:deploy` against the production database, then `npm run db:seed` once.
