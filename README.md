# NHSCP — National Health Supply Chain Platform
**Batho Pele Group · HIV Prevention Logistics · Pilot: RT75-2025**

## Prerequisites
- Node.js 20+
- pnpm (`npm install -g pnpm`)
- Free Supabase account at [supabase.com](https://supabase.com)

---

## Supabase Setup (5 minutes)

1. Go to [supabase.com](https://supabase.com) → **New project** → name it `nhscp-dev`
2. Choose a region close to you (Africa / Europe)
3. From **Project Settings → API**, copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`
4. From **Settings → Database → Connection string** (Transaction pooler, port **6543**):
   - Replace `[YOUR-PASSWORD]` → `DATABASE_URL`
5. Same section but **Direct connection** (port **5432**):
   - Replace `[YOUR-PASSWORD]` → `DIRECT_URL`

---

## Local Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Configure environment
cp .env.example .env.local
# → fill in your Supabase credentials

# 3. Push schema to Supabase
pnpm db:push

# 4. Seed SA geography + products + Gauteng facilities
pnpm db:seed

# 5. Start dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) — you'll see the login page.

---

## Database Commands

```bash
pnpm db:push       # push schema changes to Supabase (no migration file)
pnpm db:migrate    # create a migration file + push (production use)
pnpm db:seed       # seed provinces, districts, warehouses, products, facilities
pnpm db:studio     # open Prisma Studio at localhost:5555
pnpm db:reset      # WARNING: wipes all data and re-migrates
pnpm db:generate   # regenerate Prisma client after schema changes
```

---

## What Gets Seeded

| Entity | Count | Notes |
|--------|-------|-------|
| Provinces | 9 | All SA provinces |
| Districts | 52 | All health districts |
| Municipalities | 14 | Key metros + Gauteng selects |
| Warehouse hubs | 6 | Midrand active; 5 others inactive |
| RT75-2025 Products | 4 | Cupid Limited — condoms + lubricant |
| Gauteng Pilot Facilities | 50 | `onboarded: true`, real NDoH names + coordinates |

---

## Tech Stack

| Layer | Choice | Cost |
|-------|--------|------|
| Framework | Next.js 14 (App Router) | R0 |
| Database | Supabase (Postgres + Auth + Storage + Realtime) | R0 |
| ORM | Prisma | R0 |
| Styling | Tailwind CSS | R0 |
| Monorepo | Turborepo | R0 |
| Maps (later) | MapLibre GL JS | R0 |
| SMS (later) | Africa's Talking sandbox | R0 dev |
| **Total** | | **R0** |

---

## Monthly Cost: R0
Supabase free tier (500MB DB, 1GB storage) + Next.js on localhost.
Deploy to Vercel free tier when pilot goes live.

---

## Project Structure

```
nhscp/
├── apps/
│   └── web/                    # Next.js 14 — frontend + API routes
│       ├── app/
│       │   ├── (auth)/login/   # Login page
│       │   ├── (dashboard)/    # Protected app shell
│       │   └── api/health/     # Health check
│       ├── components/
│       │   └── DashboardNav.tsx
│       └── lib/
│           ├── supabase/       # Supabase client (browser + server)
│           ├── prisma.ts       # Prisma singleton
│           └── utils.ts
└── packages/
    └── database/
        └── prisma/
            ├── schema.prisma   # Full data model
            └── seed.ts         # SA geography + products + facilities
```
