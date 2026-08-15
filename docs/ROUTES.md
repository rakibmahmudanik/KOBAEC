# Route map

`✅ built` · `🔒 permission-gated` · `⏳ phase stub — schema and nav exist, UI pending`

## Public — `src/app/(public)/`

| Route | Status | Notes |
| --- | --- | --- |
| `/` | ✅ | Homepage. Live member counts, latest news, published policies, committee |
| `/about` | ✅ | About, mission, vision, membership requirements |
| `/executive-committee` | ✅ | Committee seats and terms |
| `/members` | ✅ | Public directory. Search by name/ID/city, filter by status |
| `/members/[slug]` | ✅ | Agency public profile. Suspension shown before anything else |
| `/verify` | ✅ | Membership verification by ID. `force-dynamic` — never cached |
| `/news` | ✅ | Public announcements, filterable |
| `/news/[slug]` | ✅ | Announcement with attachments |
| `/policies` | ✅ | Published public policies |
| `/policies/[slug]` | ✅ | Full text + version history (`?v=1.0` for archived versions) |
| `/contact` | ✅ | Contact routes, complaint guidance, scope of KOBAEC authority |
| `/apply` | ✅ | Membership application — agency, owner, documents, declaration |
| `/apply/submitted` | ✅ | Confirmation with reference number |
| `/apply/status` | ✅ | Status lookup by reference + email |

## Authentication — `src/app/(auth)/`

| Route | Status | Notes |
| --- | --- | --- |
| `/login` | ✅ | Credentials + TOTP second step + backup codes |
| `/forgot-password` | ✅ | Always reports success — no user enumeration |
| `/reset-password` | ✅ | Single-use token, 1-hour expiry |
| `/verify-email` | ✅ | Token verification, activates the account |

## Member portal — `src/app/portal/`

Requires authentication. KOBAEC staff are redirected to `/admin`.

| Route | Status | Notes |
| --- | --- | --- |
| `/portal` | ✅ | Dashboard: status strip, action alerts, cards, compliance snapshot |
| `/portal/announcements` | ✅ | Audience-filtered, unread highlighting |
| `/portal/announcements/[slug]` | ✅ | Opening records the read receipt |
| `/portal/policies` | ✅ | Pending acknowledgements, current policies, acceptance history |
| `/portal/policies/[slug]` | ✅ | Full text, inline acceptance, version history |
| `/portal/documents` | ✅ | Document library, grouped by category |
| `/portal/agency` | ✅ 🔒 | Profile editing (owner only), registration data read-only |
| `/portal/staff` | ✅ 🔒 | Staff accounts and their granted access |
| `/portal/membership` | ✅ | Term, fee, history, payments, certificate link |
| `/portal/membership/certificate` | ✅ | Printable certificate with server-rendered QR |
| `/portal/compliance` | ✅ | Every good-standing check with the specific failure reason |
| `/portal/messages` | ✅ | Threads with the secretariat; attachments, archive |
| `/portal/discussions` | ✅ | Forum with categories, search, threaded replies |
| `/portal/meetings` | ✅ | Upcoming and past, RSVP, published minutes |
| `/portal/votes` | ✅ | Open votes, two-step ballot, results per visibility rule |
| `/portal/messages/[id]` | ✅ | Conversation; opening clears unread |
| `/portal/discussions/new` | ✅ 🔒 | `discussions.post` |
| `/portal/discussions/[slug]` | ✅ | Replies, moderation bar for moderators |
| `/portal/meetings/[id]` | ✅ | Agenda, RSVP form, minutes, documents |
| `/portal/votes/[id]` | ✅ | Ballot + live participation |
| `/portal/membership/renew` | ✅ 🔒 | `membership.renew` — owner only |
| `/portal/complaints` | ✅ | Filed by, and against, your agency |
| `/portal/complaints/new` | ✅ 🔒 | `complaints.submit` — owner only |
| `/portal/complaints/[id]` | ✅ 🔒 | Party access only; response form for parties |
| `/portal/universities` | ✅ | Searchable database; blacklist warnings surfaced first |
| `/portal/universities/[slug]` | ✅ | Requirements, programmes, documents — no internal notes |
| `/portal/visa` | ✅ | Category grid with article counts |
| `/portal/visa/[slug]` | ✅ | Article with currency warning on procedural categories |
| `/portal/students` | ✅ 🔒 | Feature-gated; only the agency's own registrations |
| `/portal/students/new` | ✅ 🔒 | Passport pre-check that never names the holder |

## Administration — `src/app/admin/`

Requires a staff role. Member accounts are redirected to `/portal`.

| Route | Status | Permission |
| --- | --- | --- |
| `/admin` | ✅ | staff role |
| `/admin/members` | ✅ 🔒 | `members.view` |
| `/admin/members/[id]` | ✅ 🔒 | `members.view` — 7 tabs; suspend/terminate gated separately |
| `/admin/applications` | ✅ 🔒 | `applications.view` |
| `/admin/applications/[id]` | ✅ 🔒 | `applications.view`; decisions need review/approve/reject |
| `/admin/policies` | ✅ 🔒 | `policies.view` — with acceptance counts |
| `/admin/policies/new` | ✅ 🔒 | `policies.create` |
| `/admin/policies/[slug]` | ✅ 🔒 | `policies.view` — text, acceptance tracking, versions, publish |
| `/admin/announcements` | ✅ 🔒 | `announcements.view` — with read rates |
| `/admin/announcements/new` | ✅ 🔒 | `announcements.create` |
| `/admin/announcements/[slug]` | ✅ 🔒 | `announcements.view` — read receipts |
| `/admin/documents` | ✅ 🔒 | `documents.view` |
| `/admin/users` | ✅ 🔒 | `users.view` — flags privileged accounts without 2FA |
| `/admin/executive` | ✅ 🔒 | `executive.manage` |
| `/admin/reports` | ✅ 🔒 | `reports.view` |
| `/admin/audit` | ✅ 🔒 | `audit.view` |
| `/admin/settings` | ✅ 🔒 | `settings.view`; editing needs `settings.manage` |
| `/admin/search` | ✅ | staff role — results filtered per permission at query time |
| `/admin/meetings` | ✅ 🔒 | `meetings.view` — RSVP rates per meeting |
| `/admin/votes` | ✅ 🔒 | `votes.view` — turnout and quorum per vote |
| `/admin/messages` | ✅ 🔒 | `messages.send`; multi-agency needs `messages.broadcast` |
| `/admin/discussions` | ✅ 🔒 | `discussions.post` — forum overview and stats |
| `/admin/meetings/new` | ✅ 🔒 | `meetings.manage` |
| `/admin/meetings/[id]` | ✅ 🔒 | `meetings.view`; minutes need `meetings.minutes.publish` |
| `/admin/votes/new` | ✅ 🔒 | `votes.manage` |
| `/admin/votes/[id]` | ✅ 🔒 | `votes.view` — tally, turnout, named ballots |
| `/admin/messages/[id]` | ✅ 🔒 | `messages.send` |
| `/admin/renewals` | ✅ 🔒 | `payments.view`; approval needs `membership.renewal.approve` |
| `/admin/complaints` | ✅ 🔒 | `complaints.view.all` — queue with SLA and severity flags |
| `/admin/complaints/[id]` | ✅ 🔒 | Role-scoped; workflow needs `complaints.manage` |
| `/admin/disciplinary` | ✅ 🔒 | `disciplinary.view` |
| `/admin/disciplinary/new` | ✅ 🔒 | `disciplinary.issue` — shows prior record first |
| `/admin/disciplinary/[id]` | ✅ 🔒 | `disciplinary.view`; appeals need `appeals.decide` |
| `/admin/universities` | ✅ 🔒 | `universities.view` |
| `/admin/universities/new` | ✅ 🔒 | `universities.manage` |
| `/admin/universities/[slug]` | ✅ 🔒 | Notes tab needs `universities.notes.view` |
| `/admin/visa` | ✅ 🔒 | `visa.view` — coverage grid flags empty categories |
| `/admin/visa/new` | ✅ 🔒 | `visa.manage` |
| `/admin/visa/[slug]` | ✅ 🔒 | Preview, edit, archive |
| `/admin/students` | ✅ 🔒 | `members.view` — the only view of both sides of a conflict |

## Shared

| Route | Status | Notes |
| --- | --- | --- |
| `/account` | ✅ | Profile, 2FA enrolment, backup codes, sign-in history |
| `/notifications` | ✅ | Full notification list |
| `/unauthorized` | ✅ | Permission denied |
| `/not-found` | ✅ | 404 |

## API

| Route | Status | Notes |
| --- | --- | --- |
| `/api/auth/[...nextauth]` | ✅ | Auth.js handlers |
| `/api/files/[...key]` | ✅ 🔒 | Resolves key → owning record → authorisation → audited download |
| `/api/notifications/read-all` | ✅ 🔒 | Same-origin POST |
| `/api/export/[report]` | ✅ 🔒 | CSV export; per-report permission, audited |
| `/api/cron/daily` | ✅ 🔒 | Bearer `CRON_SECRET`; reminders, expiry, standing recompute |

---

## Server Actions

Mutations go through Server Actions, not REST. Each one re-validates input with Zod and
re-checks permissions server-side.

| Action | File | Permission |
| --- | --- | --- |
| `submitMembershipApplication` | `actions/applications.ts` | public, IP rate-limited |
| `lookupApplicationStatus` | `actions/applications.ts` | reference + email |
| `decideApplication` | `actions/members.ts` | `applications.review` / `.approve` / `.reject` |
| `changeAgencyStatus` | `actions/members.ts` | `members.suspend` / `.terminate` / `.reinstate` |
| `overrideStanding` | `actions/members.ts` | `members.standing.override` |
| `acceptPolicyVersion` | `actions/policies.ts` | `policies.accept` (owner only) |
| `publishPolicyVersion` | `actions/policies.ts` | `policies.publish` |
| `createPolicy` | `actions/content.ts` | `policies.create` |
| `createAnnouncement` | `actions/content.ts` | `announcements.create` (+ `.publish`) |
| `updateAgencyProfile` | `actions/agency.ts` | `agency.profile.edit` (own agency) |
| `updateSettings` | `actions/settings.ts` | `settings.manage` |
| `beginTwoFactorSetup` / `confirmTwoFactorSetup` | `actions/two-factor.ts` | authenticated |
| `disableTwoFactor` / `regenerateBackupCodes` | `actions/two-factor.ts` | password re-entry |
| `resetUserTwoFactor` | `actions/two-factor.ts` | `SUPER_ADMIN` only |
| `startAdminConversation` | `actions/messages.ts` | authenticated member |
| `startMemberConversation` | `actions/messages.ts` | `messages.send` (+ `.broadcast`) |
| `sendReply` / `toggleArchive` | `actions/messages.ts` | conversation membership |
| `createDiscussion` / `addComment` | `actions/discussions.ts` | `discussions.post` |
| `moderateDiscussion` | `actions/discussions.ts` | `discussions.moderate` |
| `createMeeting` | `actions/meetings.ts` | `meetings.manage` |
| `respondToMeeting` | `actions/meetings.ts` | authenticated |
| `publishMinutes` | `actions/meetings.ts` | `meetings.minutes.publish` |
| `createVote` / `changeVoteStatus` | `actions/votes.ts` | `votes.manage` |
| `castVote` | `actions/votes.ts` | `votes.cast` (owner only) |
| `submitRenewal` | `actions/renewal.ts` | `membership.renew` (owner only) |
| `reviewRenewal` | `actions/renewal.ts` | `membership.renewal.approve` |
| `submitComplaint` | `actions/complaints.ts` | `complaints.submit` (owner only) |
| `addComplaintUpdate` | `actions/complaints.ts` | party or handler |
| `transitionComplaint` / `assignComplaint` | `actions/complaints.ts` | `complaints.manage` |
| `issueDisciplinaryAction` | `actions/disciplinary.ts` | `disciplinary.issue` |
| `submitAppeal` | `actions/disciplinary.ts` | `appeals.submit` (owner, in window) |
| `decideAppeal` | `actions/disciplinary.ts` | `appeals.decide` |
| `saveUniversity` / `saveProgram` | `actions/universities.ts` | `universities.manage` |
| `archiveUniversity` | `actions/universities.ts` | `universities.manage` |
| `saveVisaArticle` / `archiveVisaArticle` | `actions/visa.ts` | `visa.manage` |
| `registerStudent` / `checkPassport` | `actions/students.ts` | member agency, feature-gated |
| `resolveDuplicate` | `actions/students.ts` | `members.view` |
| `loginAction` | `actions/auth.ts` | public, rate-limited |
| `requestPasswordReset` | `actions/auth.ts` | public, rate-limited |
| `resetPassword` | `actions/auth.ts` | valid token |
| `verifyEmailToken` | `actions/auth.ts` | valid token |
