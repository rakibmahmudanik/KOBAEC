# Student register

Phase 4. The most confidentiality-sensitive module in the platform, and the one whose
design constraint is easiest to get wrong.

---

## The problem it solves

Most student-poaching and transfer disputes come down to one question: *who was
representing this student first?* Without a shared record, both agencies produce their own
paperwork and KOBAEC has no independent way to date the claim.

The register fixes that by matching on **passport number** — the one identifier that stays
constant across a student's documents.

---

## The constraint that shapes everything

**Detecting a duplicate must not reveal who the other agency is.**

A member agency's client list is commercially sensitive. A duplicate check that named the
holding agency would turn a compliance tool into competitor intelligence: any member could
probe passport numbers to map a rival's pipeline.

So the member-facing response is deliberately uninformative:

> This student may already be registered with another KOBAEC member. Please contact KOBAEC
> administration for verification.

That is the whole disclosure. No agency name, no membership ID, no registration date, no
count.

### Where this is enforced

| Function | Returns to a member | Returns to the secretariat |
| --- | --- | --- |
| `checkPassport()` | `{ exists, ownedByYou }` — two booleans | n/a |
| `registerStudent()` | Generic duplicate message | Notification naming both agencies |
| `listOwnRegistrations()` | Only the caller's own agency's rows | n/a |
| `listDuplicateConflicts()` | — requires `members.view` | Both sides, with dates |

`ownedByYou` exists so an agency can be told "you already registered this" — which is its
own data, not a disclosure — rather than being sent to the secretariat about its own file.

### What the audit log records

That an agency registered a student, and whether it was flagged. Not the student's name,
not the passport number, not the other agency. The audit log is readable by anyone holding
`audit.view`; this register is not.

---

## Flow

```
Member enters passport ──▶ checkPassport()
                              │
                    ┌─────────┴──────────┐
                    ▼                    ▼
              no match            match, other agency
                    │                    │
                    ▼                    ▼
            register cleanly      register + flag duplicate
                                         │
                                         ▼
                            secretariat notified (only party
                            that can see both registrations)
                                         │
                                         ▼
                            mediates → resolveDuplicate()
                            clears flag, writes audited resolution
```

Registering over a duplicate is **permitted**. A student may genuinely have changed agency,
and blocking the second registration would let the first agency freeze a student in place.
What it triggers is mediation, not refusal.

Resolution clears the flag but deletes nothing. Both registrations stay on the register as
evidence of what happened and when.

---

## Feature gate

The module ships **off**. It is controlled by the `features.studentRegistration` setting
(Admin → Settings → Notifications).

While off, both the member and admin pages render a `PhaseStub` explaining what the module
does, rather than an empty list that looks broken. `registerStudent()` also re-checks the
setting server-side, so enabling the UI is not the same as enabling the capability.

This is deliberate: an association should adopt a shared student register by decision, not
by discovering it was on by default.

---

## Ordering matters

`listDuplicateConflicts()` returns registrations ordered by `registrationDate` ascending,
and the admin view labels the first one **"First registered"**. Under the Student Transfer
Policy the earlier registration is the stronger claim, so the ordering is doing real work —
it is not just a sort.

---

## What this module is not

It is not a student CRM. It holds the minimum needed to answer the representation question:
passport, name, contact, and which university/programme/intake the agency is working on.
Case notes, document tracking and application status belong in the agency's own systems.

Keeping it minimal is itself a privacy measure — KOBAEC should not hold more student data
than the dispute-resolution purpose requires.
