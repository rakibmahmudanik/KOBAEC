# Complaints, discipline and appeals

Phase 3. This is the part of the platform with legal weight: allegations about named
businesses, sanctions that remove an agency's livelihood, and an appeal right that has to
be real. The rules below are enforced in code, not left to operator discipline.

---

## Complaint visibility

One rule, in [`src/lib/complaint-access.ts`](../src/lib/complaint-access.ts). Every page
and action resolves access through `complaintRole()`, so there is a single place to audit.

| Role | How you get it | Sees complaint | Sees evidence | Sees internal notes | Can post | Can change status |
| --- | --- | :-: | :-: | :-: | :-: | :-: |
| `SUPER_ADMIN` | Role | ● | ● | ● | ● | ● |
| `HANDLER` | `complaints.manage`, or assigned to the case | ● | ● | ● | ● | ● |
| `COMPLAINANT` | Your agency filed it | ● | ● | — | ● | — |
| `RESPONDENT` | Your agency is named in it | ● | ● | — | ● | — |
| `OBSERVER` | `complaints.view.all` | ● | — | — | — | — |
| `NONE` | Everything else | — | — | — | — | — |

Two things worth stating plainly:

- **`complaints.view.all` is oversight, not access.** It grants the list and the case
  status for management purposes. It does not open the evidence or the handling team's
  internal notes. That is why `OBSERVER` exists as a distinct role rather than folding
  into `HANDLER`.
- **Restriction happens at query time.** `complaintScopeFilter()` is applied in the Prisma
  `where`, so rows a caller may not see are never loaded — not fetched and then hidden.

Evidence files go through [`/api/files/[...key]`](../src/app/api/files/[...key]/route.ts),
which independently re-checks party membership or handler rights and writes a `DOWNLOAD`
audit entry every time.

---

## The complaint workflow

Transitions are declared in `COMPLAINT_TRANSITIONS` and enforced server-side. A complaint
cannot jump from `SUBMITTED` to `RESOLVED` without an investigation on record.

```
SUBMITTED ──▶ UNDER_REVIEW ──▶ EVIDENCE_REQUESTED ──┐
    │              │                    │           │
    │              └────────────────────┴──▶ INVESTIGATION
    │                                            │
    │                                    ┌───────┴───────┐
    │                                    ▼               ▼
    │                                 HEARING ──▶ DECISION_PENDING
    │                                                    │
    └──────────────▶ DISMISSED ◀────────────────────────┤
                          │                              ▼
                          └──────────▶ CLOSED ◀───── RESOLVED
```

`RESOLVED` and `DISMISSED` both require a written decision — the server rejects the
transition without one.

**Severity is inferred, not chosen.** A party to a dispute is not a neutral judge of how
serious it is, so `CATEGORY_SEVERITY` maps the category to severity: document fraud is
always `CRITICAL`, regardless of who reports it.

---

## Sanctions

| Sanction | Immediate effect | Appeal window |
| --- | --- | --- |
| `NOTICE` | Record only | None |
| `FIRST_WARNING` | Permanent file entry | 14 days |
| `FINAL_WARNING` | Permanent file entry; next breach escalates | 21 days |
| `TEMPORARY_SUSPENSION` | Agency suspended, directory and verification updated, portal read-only | 21 days |
| `MEMBERSHIP_TERMINATION` | Removed from directory, all user accounts disabled, verification reports terminated | 30 days |

A notice carries no appeal right because it is a record rather than a penalty. The heavier
the sanction, the longer the window.

**Suspension and termination cascade in the same transaction** that creates the record:
agency status, membership status, user account status and public listing all change
together. `recomputeStanding()` runs immediately after, so the compliance page is correct
on the member's next request rather than after the nightly job.

A temporary suspension lifts itself. `expireServedSanctions()` runs in the daily cron,
marks the action `SERVED`, restores the agency and notifies the owner.

---

## Appeals

Permitted grounds, stated to the member in the appeal form:

1. **Procedural unfairness** — they were not given the substance of the case, or a fair
   opportunity to answer it.
2. **New evidence** — material not available when the decision was made.
3. **Disproportionate sanction** — the finding is accepted, the penalty is not.

Disagreeing with a properly reached finding is not a ground.

Lodging an appeal moves the action to `APPEALED` but **does not suspend its effect**. The
form says so explicitly — a suspended agency stays suspended while the committee
considers.

Upholding an appeal marks the sanction `OVERTURNED` and restores the agency, including
re-enabling user accounts after a termination. The action is never deleted: that it was
issued and then overturned is itself part of the member's history, and a member with two
overturned sanctions tells you something a member with none does not.

Rejecting an appeal returns the sanction to `ACTIVE`.

---

## What the audit log deliberately omits

The audit log is readable by anyone holding `audit.view`. The complaint is not. So:

- Complaint audit entries record **that** a complaint was filed and its category — never
  the allegation text.
- Vote audit entries record **that** an agency cast a ballot — never which option.
- Evidence downloads are recorded with the file name and the account that took it.

The rule: the audit log answers "who did what, when", not "what does the confidential
record say".

---

## Cron dependencies

[`/api/cron/daily`](../src/app/api/cron/daily/route.ts) runs four jobs, each isolated so
one failure does not stop the rest:

1. `sendRenewalReminders()`
2. `expireLapsedMemberships()`
3. `expireServedSanctions()` — before the standing recompute, so a lifted suspension is
   reflected the same night
4. `recomputeAllStandings()`
5. `pruneExpiredRateLimits()`

Protected by `CRON_SECRET`; refuses to run if it is unset rather than defaulting open.
