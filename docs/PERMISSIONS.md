# Permission matrix

Source of truth: [`src/lib/permissions.ts`](../src/lib/permissions.ts). This document
mirrors it — if the two disagree, the code wins.

## Resolution order

```
SUPER_ADMIN                     → every permission, short-circuit
  ↓
ROLE_BASELINE[systemRole]       → baseline set for the role
  ↓
+ executive position grants     → additive
  ↓
+ per-user PermissionGrant      → granted:true adds, granted:false denies
  ↓
explicit denies win over allows
```

Agency-scoped keys additionally require an **ownership check**. Holding
`agency.staff.manage` applies only to the caller's own agency. See `canAccessAgency`
and `requireAgencyOwner` in [`src/lib/session.ts`](../src/lib/session.ts).

`middleware.ts` runs on the edge and only separates authenticated from anonymous. It is
**not** an authorisation boundary — every real check happens server-side with database
access.

---

## Matrix

Legend: ● granted by default · ○ assignable by super admin · — never

| Permission | Super admin | Admin | Executive | Agency owner | Agency staff |
| --- | :-: | :-: | :-: | :-: | :-: |
| **Members** |
| `members.view` | ● | ● | ● | — | — |
| `members.create` | ● | ○ | — | — | — |
| `members.edit` | ● | ● | ○ | — | — |
| `members.suspend` | ● | ○ | ○ | — | — |
| `members.terminate` | ● | ○ | ○ | — | — |
| `members.reinstate` | ● | ○ | ○ | — | — |
| `members.standing.override` | ● | ○ | ○ | — | — |
| `members.export` | ● | ● | ○ | — | — |
| **Applications** |
| `applications.view` | ● | ● | ● | — | — |
| `applications.review` | ● | ● | ● | — | — |
| `applications.approve` | ● | ○ | ○ | — | — |
| `applications.reject` | ● | ○ | ○ | — | — |
| **Policies** |
| `policies.view` | ● | ● | ● | ● | ● |
| `policies.create` | ● | ○ | ○ | — | — |
| `policies.edit` | ● | ○ | ○ | — | — |
| `policies.publish` | ● | ○ | ○ | — | — |
| `policies.archive` | ● | ○ | ○ | — | — |
| `policies.acceptance.view` | ● | ● | ● | — | — |
| `policies.accept` | ● | — | — | ● | — |
| **Announcements** |
| `announcements.view` | ● | ● | ● | ● | ● |
| `announcements.create` | ● | ● | ○ | — | — |
| `announcements.publish` | ● | ○ | ○ | — | — |
| `announcements.delete` | ● | ○ | — | — | — |
| **Documents** |
| `documents.view` | ● | ● | ● | ● | ● |
| `documents.upload` | ● | ● | ○ | — | — |
| `documents.delete` | ● | ○ | — | — | — |
| `documents.restricted.view` | ● | ● | ● | — | — |
| **Communication** |
| `messages.send` | ● | ● | ● | ● | ● |
| `messages.broadcast` | ● | ○ | ○ | — | — |
| `discussions.post` | ● | ● | ● | ● | ● |
| `discussions.moderate` | ● | ● | ○ | — | — |
| **Complaints & discipline** |
| `complaints.submit` | ● | — | — | ● | — |
| `complaints.view.own` | ● | — | — | ● | — |
| `complaints.view.all` | ● | ● | ● | — | — |
| `complaints.manage` | ● | ● | ○ | — | — |
| `complaints.decide` | ● | ○ | ○ | — | — |
| `disciplinary.view` | ● | ● | ● | — | — |
| `disciplinary.issue` | ● | ○ | ○ | — | — |
| `appeals.submit` | ● | — | — | ● | — |
| `appeals.decide` | ● | ○ | ○ | — | — |
| **Meetings & voting** |
| `meetings.view` | ● | ● | ● | ● | ● |
| `meetings.manage` | ● | ● | ○ | — | — |
| `meetings.minutes.publish` | ● | ○ | ○ | — | — |
| `votes.view` | ● | ● | ● | ● | ● |
| `votes.cast` | ● | — | ● | ● | — |
| `votes.manage` | ● | ● | ○ | — | — |
| `votes.results.view` | ● | ○ | ○ | — | — |
| **Knowledge centre** |
| `universities.view` | ● | ● | ● | ● | ● |
| `universities.manage` | ● | ● | ○ | — | — |
| `universities.notes.view` | ● | ● | ● | — | — |
| `visa.view` | ● | ● | ● | ● | ● |
| `visa.manage` | ● | ● | ○ | — | — |
| **Membership lifecycle** |
| `membership.renew` | ● | — | — | ● | — |
| `membership.renewal.approve` | ● | ○ | ○ | — | — |
| `payments.view` | ● | ● | ○ | — | — |
| `payments.verify` | ● | ○ | ○ | — | — |
| `certificates.issue` | ● | ○ | ○ | — | — |
| **Agency self-service** |
| `agency.profile.edit` | ● | — | — | ● | — |
| `agency.staff.manage` | ● | — | — | ● | — |
| `agency.documents.upload` | ● | — | — | ● | — |
| **Administration** |
| `users.view` | ● | ● | ○ | — | — |
| `users.manage` | ● | ○ | — | — | — |
| `roles.assign` | ● | ○ | — | — | — |
| `permissions.manage` | ● | — | — | — | — |
| `executive.manage` | ● | ○ | — | — | — |
| `settings.view` | ● | ○ | ○ | — | — |
| `settings.manage` | ● | ○ | — | — | — |
| `reports.view` | ● | ● | ● | — | — |
| `reports.export` | ● | ○ | ○ | — | — |
| `audit.view` | ● | ○ | ○ | — | — |

---

## Deliberate restrictions

**Agency staff cannot accept policies.** Acceptance binds the agency legally. Only the
owner account holds `policies.accept`, and `acceptPolicyVersion` re-checks it server-side
regardless of what the UI rendered.

**Only super admin holds `permissions.manage`.** The ability to grant permissions is the
ability to grant every permission. It is not delegable.

**`complaints.view.all` is not the same as reading evidence.** Complaint attachments are
resolved through `/api/files/[...key]`, which checks party membership or assignment
separately — being able to list complaints does not open the evidence.

**Two-factor is mandatory for `SUPER_ADMIN`, `ADMIN` and `EXECUTIVE`** — see
`REQUIRE_2FA_ROLES`. Verification and the login flow are implemented; the enrolment
screen ships in phase 2, and `/admin/users` flags every privileged account still without
it.

---

## Adding a permission

1. Add the key to `PERMISSIONS` in `src/lib/permissions.ts` with its module and label.
2. Add it to the relevant entries in `ROLE_BASELINE` if it should be granted by default.
3. Run `npm run db:seed` — the catalogue upserts, so existing grants are preserved.
4. Enforce it with `requirePermission("your.key")` in the page or server action.
5. Update this table.
