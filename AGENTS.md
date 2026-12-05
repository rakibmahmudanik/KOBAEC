<!-- kobaec:start -->
# KOBAEC: agent handbook (entry point)

Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Prisma, Auth.js. Membership verification
and certification website of an association of Bangladeshi consultancies working on study in Korea.
Trust and accuracy come first. This file applies to every coding agent.

## First session in this repository
Do this before your first code change, if you have not already read these in this session:
1. Read `docs/agent/PROJECT-MAP.md` and `docs/agent/WORKLOG.md`.
2. Read `docs/agent/01-STRUCTURE.md`, `02-CODE-STANDARDS.md` and `08-WORKFLOW-QA.md`.
3. Check the map against the code (`package.json`, `src/`). Correct it where it is wrong or marked "verify".
4. In a few lines tell the owner what the project is, the rules that affect this task, and your plan.
   Then continue unless the task needs approval.

## Read by task
| Task | Also read (docs/agent/) |
|---|---|
| UI, component, form | 03-UI-CONSISTENCY.md |
| Animation | 04-MOTION.md |
| Public page, metadata | 05-SEO.md, 06-PERFORMANCE.md |
| Data, auth, upload, payment | 07-SECURITY-DATA.md |

## Always (even if you read nothing else)
- Keep website layout, section order, navigation, palette, fonts and routes unless asked to change them.
- No change to schema, permissions, Server Action contracts or audit logging without approval.
- Never invent data, bank numbers, people, photos or verification marks.
- Never push, deploy, or touch production data. Never print secrets.
- Reuse `components/ui`, `ds`, `shared` before creating. Tokens only, no raw hex.
- Server Components by default; validate and authorize on the server.
- Motion: `styles/motion.css` and `Reveal` only; subtle, once, respects reduced motion; none on hero or `h1` load.
- Public pages need title, description, canonical, one `h1`; private pages `noindex`.
- Verify with lint, typecheck, build, 360px and 1280px. Say "not verified" for what you did not run.

## Before you finish
Add an entry to `docs/agent/WORKLOG.md`, update `PROJECT-MAP.md` if structure changed, and explain the
result to the owner in simple Banglish.

The repository is the truth; if a document disagrees with the code, say so.
These documents replace motion and UI rules from earlier redesign or UI kit folders.
<!-- kobaec:end -->
