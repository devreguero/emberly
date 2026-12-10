# Emberly

## Stack
Next.js 15 App Router, TypeScript, Tailwind CSS v4, tRPC v11, Prisma 6 with Prisma Postgres, and NextAuth v5. Deploy on Vercel. UI is dark by default and mobile-first.

## Folder conventions
- `src/app`: App Router pages, layouts, and route handlers.
- `src/components`: shared UI and feature components.
- `src/server/api`: tRPC context, routers, and server-only procedures.
- `src/server/db.ts`: Prisma client singleton.
- `src/trpc`: client provider and typed hooks.
- `prisma`: schema, migrations, and seed script.

All application API calls go through tRPC. Keep Prisma access inside server-side tRPC procedures (authentication and the Prisma adapter are the required framework integrations).

## Database changes
Do not modify the Prisma schema without a migration. After an approved schema change, create and review a Prisma migration, then regenerate the client.
