# Code standards

## TypeScript
Strict. No `any`, no `@ts-ignore`, no non-null `!` on external data. Infer from Zod (`z.infer`) and Prisma
types. Use unions for states, not several booleans.

## Naming
Files `kebab-case.tsx`; components `PascalCase`; functions `camelCase`; constants `UPPER_SNAKE`;
booleans `is/has/can`. Named exports (default only where Next.js requires it). Follow existing names.

## React and Next.js
- Server Component by default. Add `"use client"` to the smallest interactive leaf.
- Pass only serializable, minimal props to client components. Never pass whole database records.
- No `useEffect` for data fetching or derived values.
- Filters, tabs and pagination live in `searchParams`.
- Stable keys (ids, not indexes). `params` and `searchParams` are awaited in Next 15.
- Every data route handles loading, empty, error and no-permission.

## Component shape
One job per component; split near 200 lines. Props typed; accept `className` on reusable pieces.
Order: imports (external, `@/`, relative), types, constants, component, small helpers.

```tsx
export default async function Page() {
  const user = await requirePermission("members.view");   // 1 authorize
  const rows = await listMembers(user);                    // 2 query (explicit select)
  if (!rows.length) return <EmptyState title="No members yet" />;
  return <MemberTable rows={rows} />;                      // 3 compose
}
```
(`listMembers`, `MemberTable` are illustrative names.)

## Server Actions
Order: authenticate, authorize, rate limit if public, validate with Zod, transaction, audit,
revalidate, return. Follow the result shape the project already uses. Never trust hidden fields for
ownership or price. User-facing errors are plain; log details on the server without personal data.

## Styling
Tailwind utilities with tokens. No raw hex, no inline style except CSS variables, no `!important`
(except reduced motion and print). Merge classes with the project's `cn`. Mobile first.

## Comments
Explain why, not what. Remove dead code and `console.log`.

## Dependencies
Add none without approval. State size and reason.
