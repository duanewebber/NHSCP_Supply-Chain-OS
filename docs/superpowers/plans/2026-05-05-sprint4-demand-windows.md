# Sprint 4 — Demand Windows & Magic-Link Ordering

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow Batho Pele to open a "demand window" linked to a supplier declaration, notify provinces/districts via a magic link, and let them place orders in two taps — no login required — with response-rate tracking in the admin dashboard.

**Architecture:** Three new Prisma models (`Participant`, `DemandWindow`, `MagicToken`) sit on top of the existing schema. Public routes `/order/[token]` and `/pod/[token]` bypass Supabase auth — the token IS the credential. The admin dashboard gets two new management sections (Participants and Demand Windows). Notification dispatch uses Resend (email) with a stub for WhatsApp.

**Tech Stack:** Next.js 14 App Router · Prisma 5 · Supabase · Resend · Vitest · pnpm monorepo

---

## File Map

### New files
| Path | Purpose |
|------|---------|
| `apps/web/vitest.config.ts` | Vitest test runner config |
| `apps/web/vitest.setup.ts` | Global test setup |
| `apps/web/lib/tokens.ts` | Generate + validate magic tokens |
| `apps/web/lib/__tests__/tokens.test.ts` | Token utility unit tests |
| `apps/web/lib/notifications.ts` | Send email (Resend), stub WhatsApp |
| `apps/web/app/(dashboard)/participants/page.tsx` | List all participants |
| `apps/web/app/(dashboard)/participants/new/page.tsx` | Add participant form |
| `apps/web/app/(dashboard)/participants/actions.ts` | createParticipant, toggleParticipant |
| `apps/web/app/(dashboard)/demand-windows/page.tsx` | List demand windows + response rate |
| `apps/web/app/(dashboard)/demand-windows/new/page.tsx` | Open new demand window form |
| `apps/web/app/(dashboard)/demand-windows/[id]/page.tsx` | Response tracking detail |
| `apps/web/app/(dashboard)/demand-windows/actions.ts` | createDemandWindow, closeDemandWindow |
| `apps/web/app/order/[token]/page.tsx` | Public magic-link order form |
| `apps/web/app/order/[token]/actions.ts` | submitOrder server action |
| `apps/web/app/order/[token]/confirmed/page.tsx` | Order confirmed confirmation screen |
| `apps/web/app/pod/[token]/page.tsx` | Public digital POD form |
| `apps/web/app/pod/[token]/actions.ts` | submitPod server action |
| `apps/web/app/pod/[token]/confirmed/page.tsx` | POD confirmed screen |
| `packages/database/prisma/migrations/20260505000000_demand_windows/migration.sql` | Schema migration |

### Modified files
| Path | Change |
|------|--------|
| `packages/database/prisma/schema.prisma` | Add 3 models, 4 enums; make Order.facilityId nullable; add Order.participantId + Order.magicTokenId; add Delivery.magicTokens relation |
| `apps/web/middleware.ts` | Add `/order/*` and `/pod/*` as public routes |
| `apps/web/components/DashboardNav.tsx` | Add Participants + Demand Windows nav items |
| `apps/web/package.json` | Add vitest + testing deps, add test script |

---

## Task 1: Schema + Migration

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create: `packages/database/prisma/migrations/20260505000000_demand_windows/migration.sql`

### Background

The existing schema has `Order.facilityId String` (required). Demand-window orders are placed by `Participant` (Province/District), not a specific `HealthFacility`, so `facilityId` must become nullable. `Delivery` also gains a `magicTokens` back-relation for the POD flow. The new enums and models are appended to the existing schema.

- [ ] **Step 1: Add new enums and models to schema**

Open `packages/database/prisma/schema.prisma`. After the last existing enum (find `@@schema("public")` at the end of the file) append:

```prisma
// ─── DEMAND WINDOWS ──────────────────────────────────────────────────────────

model Participant {
  id           String          @id @default(cuid())
  name         String
  type         ParticipantType
  parentId     String?
  province     String
  contactName  String
  contactEmail String?
  contactPhone String?
  active       Boolean         @default(true)
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  parent      Participant?  @relation("ParticipantParent", fields: [parentId], references: [id])
  children    Participant[] @relation("ParticipantParent")
  magicTokens MagicToken[]
  orders      Order[]

  @@index([type])
  @@index([active])
  @@schema("public")
}

model DemandWindow {
  id             String             @id @default(cuid())
  declarationId  String
  programmeId    String?
  notifyLevel    NotifyLevel        @default(PROVINCE)
  status         DemandWindowStatus @default(OPEN)
  opensAt        DateTime           @default(now())
  closesAt       DateTime
  totalAvailable Int
  notes          String?
  createdBy      String
  createdAt      DateTime           @default(now())
  updatedAt      DateTime           @updatedAt

  declaration SupplierStockDeclaration @relation(fields: [declarationId], references: [id])
  programme   Programme?               @relation(fields: [programmeId], references: [id])
  magicTokens MagicToken[]

  @@index([status])
  @@index([programmeId])
  @@schema("public")
}

model MagicToken {
  id             String         @id @default(cuid())
  token          String         @unique
  type           MagicTokenType
  participantId  String?
  demandWindowId String?
  deliveryId     String?
  used           Boolean        @default(false)
  usedAt         DateTime?
  expiresAt      DateTime
  createdAt      DateTime       @default(now())

  participant  Participant?  @relation(fields: [participantId], references: [id])
  demandWindow DemandWindow? @relation(fields: [demandWindowId], references: [id])
  delivery     Delivery?     @relation(fields: [deliveryId], references: [id])
  order        Order?

  @@index([demandWindowId])
  @@schema("public")
}

enum ParticipantType {
  PROVINCE
  DISTRICT

  @@schema("public")
}

enum NotifyLevel {
  PROVINCE
  DISTRICT
  BOTH

  @@schema("public")
}

enum DemandWindowStatus {
  OPEN
  CLOSED
  CANCELLED

  @@schema("public")
}

enum MagicTokenType {
  ORDER
  POD

  @@schema("public")
}
```

- [ ] **Step 2: Modify Order model — make facilityId nullable, add participantId + magicTokenId**

In `packages/database/prisma/schema.prisma`, find the `model Order` block. Change:

```prisma
  facilityId  String
```

To:

```prisma
  facilityId    String?
  participantId String?
  magicTokenId  String?  @unique
```

Add these relations to the `model Order` block (after existing `fund Fund?` relation):

```prisma
  participant Participant? @relation(fields: [participantId], references: [id])
  magicToken  MagicToken?  @relation(fields: [magicTokenId], references: [id])
```

Add index for participantId:

```prisma
  @@index([participantId])
```

- [ ] **Step 3: Add DemandWindow relation to Programme model**

Find `model Programme` in the schema. Add to its relations:

```prisma
  demandWindows DemandWindow[]
```

- [ ] **Step 4: Add magicTokens relation to Delivery model**

Find `model Delivery` in the schema. Add to its relations:

```prisma
  magicTokens MagicToken[]
```

- [ ] **Step 5: Add DemandWindow back-relation to SupplierStockDeclaration**

Find `model SupplierStockDeclaration` in the schema. Add:

```prisma
  demandWindows DemandWindow[]
```

- [ ] **Step 6: Regenerate Prisma client**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/.worktrees/sprint4-demand-windows
pnpm --filter database generate
```

Expected: `Generated Prisma Client ...` (no errors)

- [ ] **Step 7: Write migration SQL**

Create `packages/database/prisma/migrations/20260505000000_demand_windows/migration.sql`:

```sql
-- Make Order.facilityId nullable
ALTER TABLE "public"."Order" ALTER COLUMN "facilityId" DROP NOT NULL;

-- Add participantId and magicTokenId to Order
ALTER TABLE "public"."Order" ADD COLUMN "participantId" TEXT;
ALTER TABLE "public"."Order" ADD COLUMN "magicTokenId" TEXT UNIQUE;

-- Create enums
CREATE TYPE "public"."ParticipantType" AS ENUM ('PROVINCE', 'DISTRICT');
CREATE TYPE "public"."NotifyLevel" AS ENUM ('PROVINCE', 'DISTRICT', 'BOTH');
CREATE TYPE "public"."DemandWindowStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');
CREATE TYPE "public"."MagicTokenType" AS ENUM ('ORDER', 'POD');

-- Create Participant table
CREATE TABLE "public"."Participant" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" "public"."ParticipantType" NOT NULL,
  "parentId" TEXT,
  "province" TEXT NOT NULL,
  "contactName" TEXT NOT NULL,
  "contactEmail" TEXT,
  "contactPhone" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Participant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Participant_type_idx" ON "public"."Participant"("type");
CREATE INDEX "Participant_active_idx" ON "public"."Participant"("active");

ALTER TABLE "public"."Participant" ADD CONSTRAINT "Participant_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "public"."Participant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Create DemandWindow table
CREATE TABLE "public"."DemandWindow" (
  "id" TEXT NOT NULL,
  "declarationId" TEXT NOT NULL,
  "programmeId" TEXT,
  "notifyLevel" "public"."NotifyLevel" NOT NULL DEFAULT 'PROVINCE',
  "status" "public"."DemandWindowStatus" NOT NULL DEFAULT 'OPEN',
  "opensAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closesAt" TIMESTAMP(3) NOT NULL,
  "totalAvailable" INTEGER NOT NULL,
  "notes" TEXT,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DemandWindow_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DemandWindow_status_idx" ON "public"."DemandWindow"("status");
CREATE INDEX "DemandWindow_programmeId_idx" ON "public"."DemandWindow"("programmeId");

ALTER TABLE "public"."DemandWindow" ADD CONSTRAINT "DemandWindow_declarationId_fkey"
  FOREIGN KEY ("declarationId") REFERENCES "public"."SupplierStockDeclaration"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."DemandWindow" ADD CONSTRAINT "DemandWindow_programmeId_fkey"
  FOREIGN KEY ("programmeId") REFERENCES "public"."Programme"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Create MagicToken table
CREATE TABLE "public"."MagicToken" (
  "id" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "type" "public"."MagicTokenType" NOT NULL,
  "participantId" TEXT,
  "demandWindowId" TEXT,
  "deliveryId" TEXT,
  "used" BOOLEAN NOT NULL DEFAULT false,
  "usedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MagicToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MagicToken_token_key" ON "public"."MagicToken"("token");
CREATE INDEX "MagicToken_demandWindowId_idx" ON "public"."MagicToken"("demandWindowId");

ALTER TABLE "public"."MagicToken" ADD CONSTRAINT "MagicToken_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "public"."Participant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."MagicToken" ADD CONSTRAINT "MagicToken_demandWindowId_fkey"
  FOREIGN KEY ("demandWindowId") REFERENCES "public"."DemandWindow"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."MagicToken" ADD CONSTRAINT "MagicToken_deliveryId_fkey"
  FOREIGN KEY ("deliveryId") REFERENCES "public"."Delivery"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Add FK from Order to Participant and MagicToken
ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "public"."Participant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_magicTokenId_fkey"
  FOREIGN KEY ("magicTokenId") REFERENCES "public"."MagicToken"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Order_participantId_idx" ON "public"."Order"("participantId");
```

> **Apply via psql (NEVER use prisma migrate deploy):**
> ```bash
> psql "$DIRECT_URL" -f packages/database/prisma/migrations/20260505000000_demand_windows/migration.sql
> ```
> `DIRECT_URL` is in `apps/web/.env.local` — it uses port 5432 (not the pgBouncer port 6543).

- [ ] **Step 8: Commit**

```bash
git add packages/database/prisma/
git commit -m "feat: add Participant, DemandWindow, MagicToken schema + migration"
```

---

## Task 2: Vitest Setup

**Files:**
- Modify: `apps/web/package.json`
- Create: `apps/web/vitest.config.ts`
- Create: `apps/web/vitest.setup.ts`

- [ ] **Step 1: Install vitest and testing deps**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/.worktrees/sprint4-demand-windows/apps/web
pnpm add -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom
```

- [ ] **Step 2: Add test script to package.json**

In `apps/web/package.json`, update `"scripts"`:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run --passWithNoTests",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 3: Create vitest.config.ts**

Create `apps/web/vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
})
```

- [ ] **Step 4: Create vitest.setup.ts**

Create `apps/web/vitest.setup.ts`:

```typescript
import '@testing-library/jest-dom'
```

- [ ] **Step 5: Run test suite (should pass with 0 tests)**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/.worktrees/sprint4-demand-windows/apps/web
pnpm test
```

Expected: `No test files found` or `0 passed` — no failures.

- [ ] **Step 6: Commit**

```bash
git add apps/web/vitest.config.ts apps/web/vitest.setup.ts apps/web/package.json
git commit -m "chore: add vitest test infrastructure"
```

---

## Task 3: Token Utilities

**Files:**
- Create: `apps/web/lib/tokens.ts`
- Create: `apps/web/lib/__tests__/tokens.test.ts`

- [ ] **Step 1: Write failing test**

Create `apps/web/lib/__tests__/tokens.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { isTokenValid, isTokenExpired, generateToken, tokenExpiresAt, podTokenExpiresAt } from '../tokens'

describe('isTokenExpired', () => {
  it('returns true when expiresAt is in the past', () => {
    const past = new Date(Date.now() - 1000)
    expect(isTokenExpired(past)).toBe(true)
  })

  it('returns false when expiresAt is in the future', () => {
    const future = new Date(Date.now() + 60_000)
    expect(isTokenExpired(future)).toBe(false)
  })

  it('returns true when expiresAt is exactly now (boundary)', () => {
    const now = new Date()
    expect(isTokenExpired(now)).toBe(true)
  })
})

describe('isTokenValid', () => {
  it('returns true for unused, unexpired token', () => {
    const token = { used: false, expiresAt: new Date(Date.now() + 60_000) }
    expect(isTokenValid(token)).toBe(true)
  })

  it('returns false for used token', () => {
    const token = { used: true, expiresAt: new Date(Date.now() + 60_000) }
    expect(isTokenValid(token)).toBe(false)
  })

  it('returns false for expired token', () => {
    const token = { used: false, expiresAt: new Date(Date.now() - 1000) }
    expect(isTokenValid(token)).toBe(false)
  })

  it('returns false for used AND expired token', () => {
    const token = { used: true, expiresAt: new Date(Date.now() - 1000) }
    expect(isTokenValid(token)).toBe(false)
  })
})

describe('generateToken', () => {
  it('returns a 64-char hex string', () => {
    const token = generateToken()
    expect(token).toHaveLength(64)
    expect(token).toMatch(/^[0-9a-f]{64}$/)
  })

  it('returns unique values on each call', () => {
    expect(generateToken()).not.toBe(generateToken())
  })
})

describe('tokenExpiresAt', () => {
  it('returns a Date equal to windowClosesAt', () => {
    const closes = new Date('2026-06-01T12:00:00Z')
    expect(tokenExpiresAt(closes).getTime()).toBe(closes.getTime())
  })
})

describe('podTokenExpiresAt', () => {
  it('returns a Date approximately 7 days in the future', () => {
    const before = Date.now()
    const expiry = podTokenExpiresAt()
    const after = Date.now()
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
    expect(expiry.getTime()).toBeGreaterThanOrEqual(before + sevenDaysMs)
    expect(expiry.getTime()).toBeLessThanOrEqual(after + sevenDaysMs)
  })
})
```

- [ ] **Step 2: Run test — verify FAIL**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/.worktrees/sprint4-demand-windows/apps/web
pnpm test
```

Expected: FAIL — `Cannot find module '../tokens'`

- [ ] **Step 3: Implement tokens.ts**

Create `apps/web/lib/tokens.ts`:

```typescript
/**
 * Magic token utilities.
 * Tokens are 64-char hex strings generated with crypto.randomBytes(32).
 * Single-use, hard-expire at expiresAt.
 */
import { randomBytes } from 'crypto'

/** Generate a cryptographically secure magic token. */
export function generateToken(): string {
  return randomBytes(32).toString('hex')
}

/** Returns true if the token's expiry time has passed. */
export function isTokenExpired(expiresAt: Date): boolean {
  return expiresAt <= new Date()
}

/** Returns true if the token can still be used (not used, not expired). */
export function isTokenValid(token: { used: boolean; expiresAt: Date }): boolean {
  return !token.used && !isTokenExpired(token.expiresAt)
}

/**
 * Returns the expiry Date for an ORDER token.
 * Token expires when the demand window closes.
 */
export function tokenExpiresAt(windowClosesAt: Date): Date {
  return new Date(windowClosesAt.getTime())
}

/**
 * Returns the expiry Date for a POD token.
 * POD tokens valid for 7 days from dispatch.
 */
export function podTokenExpiresAt(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}
```

- [ ] **Step 4: Run test — verify PASS**

```bash
pnpm test
```

Expected: `9 passed` (or similar count), 0 failures.

- [ ] **Step 5: Commit**

```bash
git add apps/web/lib/tokens.ts apps/web/lib/__tests__/tokens.test.ts
git commit -m "feat: add magic token utilities with tests"
```

---

## Task 4: Notifications Library

**Files:**
- Create: `apps/web/lib/notifications.ts`

This is a pure output module — no test needed beyond visual verification. Resend is the email provider. WhatsApp (Twilio) is stubbed with a console.log until credentials are available.

- [ ] **Step 1: Install Resend**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/.worktrees/sprint4-demand-windows/apps/web
pnpm add resend
```

- [ ] **Step 2: Create notifications.ts**

Create `apps/web/lib/notifications.ts`:

```typescript
import { Resend } from 'resend'

// Lazy singleton — env vars may be absent during build
let _resend: Resend | null = null
function getResend(): Resend {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY ?? '')
  return _resend
}

// ─── Payload builders (pure functions — easy to test) ─────────────────────

export interface OrderNotificationPayload {
  orderUrl: string
  subject: string
  emailHtml: string
  whatsappBody: string
}

export function buildOrderNotificationPayload(opts: {
  participantName: string
  productName: string
  quantityAvailable: number
  closesAt: Date
  token: string
  baseUrl: string
}): OrderNotificationPayload {
  const { participantName, productName, quantityAvailable, closesAt, token, baseUrl } = opts
  const orderUrl = `${baseUrl}/order/${token}`
  const deadline = closesAt.toLocaleString('en-ZA', {
    timeZone: 'Africa/Johannesburg',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return {
    orderUrl,
    subject: `[NHSCP] Stock available — ${productName} — order by ${deadline}`,
    emailHtml: `
      <p>Dear ${participantName},</p>
      <p>Stock is now available for ordering under the NHSCP programme (RT75-2025).</p>
      <p><strong>Product:</strong> ${productName}<br/>
      <strong>Available:</strong> ${quantityAvailable.toLocaleString()} units<br/>
      <strong>Order by:</strong> ${deadline}</p>
      <p><a href="${orderUrl}" style="background:#1e6e25;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">Place Order →</a></p>
      <p style="color:#94a3b8;font-size:12px;">This link is unique to ${participantName} and expires at ${deadline}.<br/>NHSCP · RT75-2025 · Batho Pele Group</p>
    `,
    whatsappBody: `[NHSCP] Stock available: ${productName} (${quantityAvailable.toLocaleString()} units). Order by ${deadline}: ${orderUrl}`,
  }
}

// ─── Dispatch functions ────────────────────────────────────────────────────

interface ParticipantContact {
  name: string
  contactEmail: string | null
  contactPhone: string | null
}

export async function notifyParticipantWindowOpen(opts: {
  participant: ParticipantContact
  payload: OrderNotificationPayload
}): Promise<void> {
  const { participant, payload } = opts

  // Email via Resend
  if (participant.contactEmail && process.env.RESEND_API_KEY) {
    try {
      await getResend().emails.send({
        from: process.env.RESEND_FROM_EMAIL ?? 'noreply@bathopele.co.za',
        to: participant.contactEmail,
        subject: payload.subject,
        html: payload.emailHtml,
      })
    } catch (err) {
      console.error('[notifications] Resend error:', err)
    }
  }

  // WhatsApp stub — log until Twilio credentials are configured
  if (participant.contactPhone) {
    console.log('[notifications] WhatsApp stub:', {
      to: participant.contactPhone,
      body: payload.whatsappBody,
    })
    // TODO: Replace stub with Twilio when TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
    // TWILIO_WHATSAPP_FROM are available in .env.local
  }
}
```

- [ ] **Step 3: Add env vars to .env.local** (if not already there)

```bash
# In apps/web/.env.local, add:
# RESEND_API_KEY=re_xxxxx
# RESEND_FROM_EMAIL=noreply@bathopele.co.za
# NEXT_PUBLIC_APP_URL=http://localhost:3000
```

These are optional for development — when absent, notifications are silently skipped.

- [ ] **Step 4: Commit**

```bash
git add apps/web/lib/notifications.ts apps/web/package.json
git commit -m "feat: add notifications library (Resend email + WhatsApp stub)"
```

---

## Task 5: Participants Management

**Files:**
- Create: `apps/web/app/(dashboard)/participants/actions.ts`
- Create: `apps/web/app/(dashboard)/participants/page.tsx`
- Create: `apps/web/app/(dashboard)/participants/new/page.tsx`

- [ ] **Step 1: Create participants actions**

Create `apps/web/app/(dashboard)/participants/actions.ts`:

```typescript
'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

async function requireAdmin() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPER_ADMIN') throw new Error('Unauthorized')
  return profile
}

export async function createParticipant(formData: FormData) {
  await requireAdmin()

  const name = formData.get('name') as string
  const type = formData.get('type') as 'PROVINCE' | 'DISTRICT'
  const province = formData.get('province') as string
  const contactName = formData.get('contactName') as string
  const contactEmail = (formData.get('contactEmail') as string) || null
  const contactPhone = (formData.get('contactPhone') as string) || null
  const parentId = (formData.get('parentId') as string) || null

  if (!name || !type || !province || !contactName) {
    throw new Error('Name, type, province and contact name are required')
  }

  await prisma.participant.create({
    data: { name, type, province, contactName, contactEmail, contactPhone, parentId },
  })

  revalidatePath('/participants')
  redirect('/participants')
}

export async function toggleParticipant(formData: FormData) {
  await requireAdmin()
  const id = formData.get('id') as string
  const current = await prisma.participant.findUnique({ where: { id }, select: { active: true } })
  if (!current) throw new Error('Participant not found')
  await prisma.participant.update({ where: { id }, data: { active: !current.active } })
  revalidatePath('/participants')
}
```

- [ ] **Step 2: Create participants list page**

Create `apps/web/app/(dashboard)/participants/page.tsx`:

```tsx
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { toggleParticipant } from './actions'

export default async function ParticipantsPage() {
  const participants = await prisma.participant.findMany({
    orderBy: [{ type: 'asc' }, { province: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { orders: true } } },
  })

  const provinces = participants.filter(p => p.type === 'PROVINCE')
  const districts = participants.filter(p => p.type === 'DISTRICT')

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Participants</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
            Provinces and districts that receive demand window notifications
          </p>
        </div>
        <Link
          href="/participants/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white"
          style={{ background: '#1e6e25' }}
        >
          + Add Participant
        </Link>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Provinces', count: provinces.length, active: provinces.filter(p => p.active).length },
          { label: 'Districts', count: districts.length, active: districts.filter(p => p.active).length },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl p-4" style={{ border: '1px solid #e2e8f0' }}>
            <p className="text-xs font-medium uppercase tracking-wide" style={{ color: '#94a3b8' }}>{s.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: '#0f172a' }}>{s.count}</p>
            <p className="text-xs mt-0.5" style={{ color: '#94a3b8' }}>{s.active} active</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Name', 'Type', 'Province', 'Contact', 'Orders', 'Status', ''].map(h => (
                <th key={h} scope="col" className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {participants.map((p, i) => (
              <tr key={p.id} style={{ borderBottom: i < participants.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                <td className="px-4 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{p.name}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.type === 'PROVINCE' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                    {p.type}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>{p.province}</td>
                <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>
                  <p>{p.contactName}</p>
                  {p.contactEmail && <p className="text-[10px]" style={{ color: '#94a3b8' }}>{p.contactEmail}</p>}
                </td>
                <td className="px-4 py-2.5 text-xs font-mono" style={{ color: '#64748b' }}>{p._count.orders}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {p.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <form action={toggleParticipant}>
                    <input type="hidden" name="id" value={p.id} />
                    <button type="submit" className="text-[10px] font-medium" style={{ color: '#64748b' }}>
                      {p.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {participants.length === 0 && (
          <div className="px-4 py-10 text-center text-sm" style={{ color: '#94a3b8' }}>
            No participants yet.{' '}
            <Link href="/participants/new" className="text-blue-600 underline">Add the first one.</Link>
          </div>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create new participant form**

Create `apps/web/app/(dashboard)/participants/new/page.tsx`:

```tsx
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { createParticipant } from '../actions'

const SA_PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal',
  'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
]

export default async function NewParticipantPage() {
  const provinces = await prisma.participant.findMany({
    where: { type: 'PROVINCE', active: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  })

  return (
    <div className="max-w-lg">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/participants" className="text-xs" style={{ color: '#64748b' }}>← Participants</Link>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Add Participant</h1>
      </div>

      <div className="bg-white rounded-xl p-6" style={{ border: '1px solid #e2e8f0' }}>
        <form action={createParticipant} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Type *</label>
              <select name="type" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
                <option value="PROVINCE">Province</option>
                <option value="DISTRICT">District</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Province *</label>
              <select name="province" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
                <option value="">Select…</option>
                {SA_PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Name *</label>
            <input name="name" type="text" required placeholder="e.g. Gauteng Province Health" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Parent Province (for Districts)</label>
            <select name="parentId" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="">None</option>
              {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Contact Person *</label>
            <input name="contactName" type="text" required placeholder="Full name" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Email</label>
              <input name="contactEmail" type="email" placeholder="contact@province.gov.za" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>WhatsApp / Phone</label>
              <input name="contactPhone" type="tel" placeholder="+27 82 000 0000" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="submit" className="px-5 py-2 text-sm font-semibold rounded-lg text-white" style={{ background: '#1e6e25' }}>
              Add Participant
            </button>
            <Link href="/participants" className="px-5 py-2 text-sm font-semibold rounded-lg" style={{ background: '#f1f5f9', color: '#475569' }}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/\(dashboard\)/participants/
git commit -m "feat: add participants management (list, create, toggle)"
```

---

## Task 6: Demand Windows Management

**Files:**
- Create: `apps/web/app/(dashboard)/demand-windows/actions.ts`
- Create: `apps/web/app/(dashboard)/demand-windows/page.tsx`
- Create: `apps/web/app/(dashboard)/demand-windows/new/page.tsx`
- Create: `apps/web/app/(dashboard)/demand-windows/[id]/page.tsx`

- [ ] **Step 1: Create demand window actions**

Create `apps/web/app/(dashboard)/demand-windows/actions.ts`:

```typescript
'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { generateToken, tokenExpiresAt } from '@/lib/tokens'
import { buildOrderNotificationPayload, notifyParticipantWindowOpen } from '@/lib/notifications'

async function requireAdmin() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPER_ADMIN') throw new Error('Unauthorized')
  return profile
}

export async function createDemandWindow(formData: FormData) {
  const admin = await requireAdmin()

  const declarationId = formData.get('declarationId') as string
  const programmeId = formData.get('programmeId') as string
  const notifyLevel = formData.get('notifyLevel') as 'PROVINCE' | 'DISTRICT' | 'BOTH'
  const closesAtRaw = formData.get('closesAt') as string
  const totalAvailable = parseInt(formData.get('totalAvailable') as string, 10)
  const notes = (formData.get('notes') as string) || null

  if (!declarationId || !programmeId || !notifyLevel || !closesAtRaw || isNaN(totalAvailable)) {
    throw new Error('All fields are required')
  }

  const closesAt = new Date(closesAtRaw)
  if (closesAt <= new Date()) throw new Error('Closing time must be in the future')

  const participantFilter =
    notifyLevel === 'PROVINCE' ? { type: 'PROVINCE' as const } :
    notifyLevel === 'DISTRICT' ? { type: 'DISTRICT' as const } :
    {}

  const participants = await prisma.participant.findMany({
    where: { active: true, ...participantFilter },
  })

  if (participants.length === 0) {
    throw new Error('No active participants found for the selected notify level')
  }

  const declaration = await prisma.supplierStockDeclaration.findUnique({
    where: { id: declarationId },
    include: { Product: true },
  })
  if (!declaration) throw new Error('Declaration not found')

  const demandWindow = await prisma.$transaction(async (tx) => {
    const dw = await tx.demandWindow.create({
      data: {
        declarationId,
        programmeId,
        notifyLevel,
        closesAt,
        totalAvailable,
        notes,
        createdBy: admin.id,
      },
    })

    // One token per participant
    await tx.magicToken.createMany({
      data: participants.map(p => ({
        token: generateToken(),
        type: 'ORDER' as const,
        participantId: p.id,
        demandWindowId: dw.id,
        expiresAt: tokenExpiresAt(closesAt),
      })),
    })

    return dw
  })

  // Send notifications (fire-and-forget after transaction)
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const tokens = await prisma.magicToken.findMany({
    where: { demandWindowId: demandWindow.id },
    include: { participant: true },
  })

  await Promise.all(
    tokens.map(async (t) => {
      if (!t.participant) return
      const payload = buildOrderNotificationPayload({
        participantName: t.participant.name,
        productName: declaration.Product.name,
        quantityAvailable: totalAvailable,
        closesAt,
        token: t.token,
        baseUrl,
      })
      await notifyParticipantWindowOpen({ participant: t.participant, payload })
    })
  )

  revalidatePath('/demand-windows')
  redirect(`/demand-windows/${demandWindow.id}`)
}

export async function closeDemandWindow(formData: FormData) {
  await requireAdmin()
  const id = formData.get('id') as string
  await prisma.demandWindow.update({
    where: { id },
    data: { status: 'CLOSED' },
  })
  revalidatePath('/demand-windows')
  revalidatePath(`/demand-windows/${id}`)
}
```

- [ ] **Step 2: Create demand windows list page**

Create `apps/web/app/(dashboard)/demand-windows/page.tsx`:

```tsx
import Link from 'next/link'
import { prisma } from '@/lib/prisma'

export default async function DemandWindowsPage() {
  const windows = await prisma.demandWindow.findMany({
    include: {
      declaration: { include: { Product: true, Supplier: true } },
      magicTokens: { select: { used: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Demand Windows</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Ordering windows sent to provinces and districts</p>
        </div>
        <Link
          href="/demand-windows/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white"
          style={{ background: '#1e6e25' }}
        >
          + Open Window
        </Link>
      </div>

      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Product', 'Supplier', 'Notify Level', 'Closes', 'Response', 'Status', ''].map(h => (
                <th key={h} scope="col" className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8', background: '#f8fafc' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {windows.map((w, i) => {
              const total = w.magicTokens.length
              const ordered = w.magicTokens.filter(t => t.used).length
              const pct = total > 0 ? Math.round((ordered / total) * 100) : 0
              const nowOpen = w.status === 'OPEN' && new Date(w.closesAt) > new Date()
              return (
                <tr key={w.id} style={{ borderBottom: i < windows.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                  <td className="px-4 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{w.declaration.Product.name}</td>
                  <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>{w.declaration.Supplier.name}</td>
                  <td className="px-4 py-2.5">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{w.notifyLevel}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>
                    {new Date(w.closesAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: '#f1f5f9' }}>
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct === 100 ? '#22c55e' : '#f59e0b' }} />
                      </div>
                      <span className="text-[10px] font-mono" style={{ color: '#475569' }}>{ordered}/{total}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      nowOpen ? 'bg-green-50 text-green-700' :
                      w.status === 'OPEN' && !nowOpen ? 'bg-amber-50 text-amber-700' :
                      w.status === 'CLOSED' ? 'bg-gray-100 text-gray-500' :
                      'bg-red-50 text-red-700'
                    }`}>
                      {w.status === 'OPEN' && !nowOpen ? 'Expired' : w.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <Link href={`/demand-windows/${w.id}`} className="text-[10px] font-medium text-blue-600">View →</Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {windows.length === 0 && (
          <div className="px-4 py-10 text-center text-sm" style={{ color: '#94a3b8' }}>
            No demand windows yet.{' '}
            <Link href="/demand-windows/new" className="text-blue-600 underline">Open the first one.</Link>
          </div>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create new demand window form**

Create `apps/web/app/(dashboard)/demand-windows/new/page.tsx`:

```tsx
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { createDemandWindow } from '../actions'

export default async function NewDemandWindowPage() {
  const [declarations, programmes] = await Promise.all([
    prisma.supplierStockDeclaration.findMany({
      where: { pipelineStatus: 'SABS_PASSED_TRANSIT' },
      include: { Product: true, Supplier: true },
      orderBy: { declaredAt: 'desc' },
    }),
    prisma.programme.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, contractRef: true },
    }),
  ])

  const defaultCloses = new Date(Date.now() + 72 * 60 * 60 * 1000)
  const defaultClosesValue = defaultCloses.toISOString().slice(0, 16)

  return (
    <div className="space-y-5 max-w-xl">
      <div className="flex items-center gap-3">
        <Link href="/demand-windows" className="text-xs" style={{ color: '#64748b' }}>← Demand Windows</Link>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Open Demand Window</h1>
      </div>

      {declarations.length === 0 && (
        <div className="rounded-xl p-4 text-sm" style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e' }}>
          ⚠ No declarations in <strong>SABS Passed / In Transit</strong> status. Advance a declaration to that stage first.
        </div>
      )}

      <div className="bg-white rounded-xl p-6" style={{ border: '1px solid #e2e8f0' }}>
        <form action={createDemandWindow} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Stock Declaration (SABS Passed) *</label>
            <select name="declarationId" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="">Select declaration…</option>
              {declarations.map(d => (
                <option key={d.id} value={d.id}>
                  {d.Supplier.name} — {d.Product.name} — {d.quantityUnits.toLocaleString()} units
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Programme *</label>
            <select name="programmeId" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="">Select programme…</option>
              {programmes.map(p => (
                <option key={p.id} value={p.id}>{p.name}{p.contractRef ? ` (${p.contractRef})` : ''}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Total Available (units) *</label>
            <input name="totalAvailable" type="number" required min={1} placeholder="e.g. 500000"
              className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Notify Level *</label>
            <select name="notifyLevel" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="PROVINCE">Province only — each province orders for its entire area</option>
              <option value="DISTRICT">Districts — each district orders independently</option>
              <option value="BOTH">Both — provinces AND districts get separate links</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Order Deadline *</label>
            <input name="closesAt" type="datetime-local" required defaultValue={defaultClosesValue}
              className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Notes (optional)</label>
            <textarea name="notes" rows={2} placeholder="Any additional information for participants…"
              className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div className="rounded-lg p-3 text-xs" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}>
            ⚡ Opening this window will immediately send email + WhatsApp notifications to all active participants at the selected notify level.
          </div>

          <div className="flex gap-3 pt-2">
            <button type="submit" className="px-5 py-2 text-sm font-semibold rounded-lg text-white" style={{ background: '#1e6e25' }}
              disabled={declarations.length === 0}>
              Open Window &amp; Notify
            </button>
            <Link href="/demand-windows" className="px-5 py-2 text-sm font-semibold rounded-lg" style={{ background: '#f1f5f9', color: '#475569' }}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Create demand window detail / response tracking page**

Create `apps/web/app/(dashboard)/demand-windows/[id]/page.tsx`:

```tsx
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { closeDemandWindow } from '../actions'

export const revalidate = 60 // ISR — refresh response rate every minute

export default async function DemandWindowDetailPage({ params }: { params: { id: string } }) {
  const dw = await prisma.demandWindow.findUnique({
    where: { id: params.id },
    include: {
      declaration: { include: { Product: true, Supplier: true } },
      magicTokens: {
        include: {
          participant: true,
          order: { select: { id: true, orderRef: true, status: true, lines: { select: { quantityRequested: true } } } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  if (!dw) notFound()

  const total = dw.magicTokens.length
  const ordered = dw.magicTokens.filter(t => t.used).length
  const pct = total > 0 ? Math.round((ordered / total) * 100) : 0
  const totalUnitsRequested = dw.magicTokens
    .filter(t => t.order)
    .reduce((sum, t) => sum + (t.order?.lines.reduce((s, l) => s + l.quantityRequested, 0) ?? 0), 0)
  const isOpen = dw.status === 'OPEN' && new Date(dw.closesAt) > new Date()

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <Link href="/demand-windows" className="text-xs mb-1 inline-block" style={{ color: '#64748b' }}>← Demand Windows</Link>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>
            {dw.declaration.Product.name}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
            {dw.declaration.Supplier.name} · {dw.totalAvailable.toLocaleString()} units available
          </p>
        </div>
        {isOpen && (
          <form action={closeDemandWindow}>
            <input type="hidden" name="id" value={dw.id} />
            <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg" style={{ background: '#fee2e2', color: '#dc2626' }}>
              Close Window
            </button>
          </form>
        )}
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Participants Notified', value: total },
          { label: 'Orders Placed', value: ordered },
          { label: 'Response Rate', value: `${pct}%` },
          { label: 'Units Requested', value: totalUnitsRequested.toLocaleString() },
        ].map(k => (
          <div key={k.label} className="bg-white rounded-xl p-4" style={{ border: '1px solid #e2e8f0' }}>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#94a3b8' }}>{k.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: '#0f172a' }}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Meta */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <div className="grid grid-cols-3 gap-4 text-xs">
          <div>
            <p className="font-medium uppercase tracking-wide mb-0.5" style={{ color: '#94a3b8' }}>Status</p>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              isOpen ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'
            }`}>{isOpen ? 'OPEN' : dw.status}</span>
          </div>
          <div>
            <p className="font-medium uppercase tracking-wide mb-0.5" style={{ color: '#94a3b8' }}>Notify Level</p>
            <p style={{ color: '#0f172a' }}>{dw.notifyLevel}</p>
          </div>
          <div>
            <p className="font-medium uppercase tracking-wide mb-0.5" style={{ color: '#94a3b8' }}>Deadline</p>
            <p style={{ color: '#0f172a' }}>
              {new Date(dw.closesAt).toLocaleString('en-ZA', {
                timeZone: 'Africa/Johannesburg',
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
          </div>
        </div>
        {dw.notes && (
          <p className="text-xs mt-3 pt-3" style={{ color: '#64748b', borderTop: '1px solid #f1f5f9' }}>{dw.notes}</p>
        )}
      </div>

      {/* Participant response table */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <div className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
          <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Participant Responses</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Participant', 'Type', 'Province', 'Response', 'Units', 'Order'].map(h => (
                <th key={h} scope="col" className="text-left px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dw.magicTokens.map((t, i) => {
              const units = t.order?.lines.reduce((s, l) => s + l.quantityRequested, 0) ?? 0
              return (
                <tr key={t.id} style={{ borderBottom: i < dw.magicTokens.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                  <td className="px-4 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{t.participant?.name ?? '—'}</td>
                  <td className="px-4 py-2.5">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${t.participant?.type === 'PROVINCE' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                      {t.participant?.type ?? '—'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>{t.participant?.province ?? '—'}</td>
                  <td className="px-4 py-2.5">
                    {t.used ? (
                      <span className="text-[10px] font-semibold text-green-700">✓ Ordered</span>
                    ) : (
                      <span className="text-[10px] text-gray-400">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs font-mono" style={{ color: t.used ? '#0f172a' : '#94a3b8' }}>
                    {t.used ? units.toLocaleString() : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {t.order ? (
                      <Link href={`/orders/${t.order.id}`} className="text-blue-600 font-mono text-[10px]">
                        {t.order.orderRef.slice(0, 12)}…
                      </Link>
                    ) : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/\(dashboard\)/demand-windows/
git commit -m "feat: add demand windows management (list, create, response tracking)"
```

---

## Task 7: Middleware + Public Routes

**Files:**
- Modify: `apps/web/middleware.ts`
- Create: `apps/web/app/order/[token]/page.tsx`
- Create: `apps/web/app/order/[token]/actions.ts`
- Create: `apps/web/app/order/[token]/confirmed/page.tsx`

- [ ] **Step 1: Update middleware to allow public order routes**

In `apps/web/middleware.ts`, change the `isPublicRoute` line from:

```typescript
  const isPublicRoute = request.nextUrl.pathname.startsWith('/api/')
```

To:

```typescript
  const isPublicRoute = request.nextUrl.pathname.startsWith('/api/') ||
                        request.nextUrl.pathname.startsWith('/order/') ||
                        request.nextUrl.pathname.startsWith('/pod/')
```

- [ ] **Step 2: Create public order form page**

Create `apps/web/app/order/[token]/page.tsx`:

```tsx
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'
import { submitOrder } from './actions'

export default async function MagicOrderPage({ params }: { params: { token: string } }) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token: params.token },
    include: {
      participant: true,
      demandWindow: {
        include: {
          declaration: { include: { Product: true } },
        },
      },
    },
  })

  if (!magicToken || magicToken.type !== 'ORDER') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
        <div className="w-full max-w-md text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-100 mb-6">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Invalid Order Link</h1>
          <p className="text-sm text-gray-500 mb-6">This ordering link is not recognised. It may have been copied incorrectly or removed.</p>
          <p className="text-xs text-gray-400">NHSCP · RT75-2025 · Batho Pele Group</p>
        </div>
      </div>
    )
  }

  const valid = isTokenValid(magicToken)
  const windowOpen = magicToken.demandWindow?.status === 'OPEN' && new Date(magicToken.demandWindow.closesAt) > new Date()
  const product = magicToken.demandWindow?.declaration.Product
  const available = magicToken.demandWindow?.totalAvailable ?? 0
  const closesAt = magicToken.demandWindow?.closesAt

  const submitWithToken = submitOrder.bind(null, params.token)

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: '#1e6e25' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
          </div>
          <h1 className="text-lg font-bold" style={{ color: '#0f172a' }}>NHSCP Stock Order</h1>
          <p className="text-xs mt-1" style={{ color: '#64748b' }}>
            RT75-2025 · {magicToken.participant?.name}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6" style={{ border: '1px solid #e2e8f0' }}>
          {/* Expired / used */}
          {!valid && (
            <div className="text-center py-6">
              <div className="text-4xl mb-3" aria-hidden="true">{magicToken.used ? '✅' : '⏰'}</div>
              <h2 className="font-semibold text-sm" style={{ color: '#0f172a' }}>
                {magicToken.used ? 'Order already placed' : 'This link has expired'}
              </h2>
              <p className="text-xs mt-2" style={{ color: '#64748b' }}>
                {magicToken.used
                  ? 'Your order has been recorded. Contact Batho Pele Group to amend it.'
                  : 'The ordering window for this stock has closed. Contact Batho Pele Group for assistance.'}
              </p>
            </div>
          )}

          {/* Window closed by admin */}
          {!windowOpen && valid && (
            <div className="text-center py-6">
              <div className="text-4xl mb-3" aria-hidden="true">🔒</div>
              <h2 className="font-semibold text-sm" style={{ color: '#0f172a' }}>Window closed</h2>
              <p className="text-xs mt-2" style={{ color: '#64748b' }}>
                This ordering window has been closed by the programme operator.
              </p>
            </div>
          )}

          {/* Active form */}
          {valid && windowOpen && product && (
            <form action={submitWithToken} className="space-y-5">
              {/* Stock info */}
              <div className="rounded-xl p-4" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#4ade80' }}>Available Stock</p>
                <p className="text-base font-bold" style={{ color: '#0f172a' }}>{product.name}</p>
                <p className="text-xs mt-1" style={{ color: '#475569' }}>
                  {available.toLocaleString()} units available
                </p>
                {closesAt && (
                  <p className="text-xs mt-1 font-semibold" style={{ color: '#dc2626' }}>
                    Order by:{' '}
                    {new Date(closesAt).toLocaleString('en-ZA', {
                      timeZone: 'Africa/Johannesburg',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                )}
              </div>

              {/* Quantity */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>
                  Quantity needed (units) *
                </label>
                <input
                  name="quantity"
                  type="number"
                  required
                  min={1}
                  max={available}
                  placeholder="e.g. 50000"
                  className="w-full px-4 py-3 text-lg font-bold border-2 rounded-xl focus:outline-none focus:border-green-500"
                  style={{ borderColor: '#d1d5db', color: '#0f172a' }}
                />
                <p className="text-[10px] mt-1" style={{ color: '#94a3b8' }}>
                  Maximum: {available.toLocaleString()} units
                </p>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                  Notes (optional)
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Delivery instructions, special requirements…"
                  className="w-full px-3 py-2 text-sm border rounded-xl focus:outline-none"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 text-sm font-bold rounded-xl text-white"
                style={{ background: '#1e6e25' }}
              >
                Place Order →
              </button>

              <p className="text-[10px] text-center" style={{ color: '#94a3b8' }}>
                This link is unique to {magicToken.participant?.name}. No login required.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create submitOrder server action**

Create `apps/web/app/order/[token]/actions.ts`:

```typescript
'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'

export async function submitOrder(token: string, formData: FormData) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token },
    include: {
      demandWindow: {
        include: {
          declaration: { include: { Product: true } },
        },
      },
      participant: true,
    },
  })

  if (!magicToken) throw new Error('Invalid link')
  if (!isTokenValid(magicToken)) throw new Error('This ordering link has expired or already been used')
  if (!magicToken.demandWindow || magicToken.demandWindow.status !== 'OPEN') {
    throw new Error('This ordering window is closed')
  }
  if (new Date(magicToken.demandWindow.closesAt) <= new Date()) {
    throw new Error('This ordering window has passed its deadline')
  }

  const quantityRaw = formData.get('quantity') as string
  const notes = (formData.get('notes') as string) || null
  const quantity = parseInt(quantityRaw, 10)

  if (isNaN(quantity) || quantity <= 0) throw new Error('Enter a valid quantity')
  if (quantity > magicToken.demandWindow.totalAvailable) {
    throw new Error(`Maximum available is ${magicToken.demandWindow.totalAvailable.toLocaleString()} units`)
  }

  const productId = magicToken.demandWindow.declaration.productId

  const order = await prisma.$transaction(async (tx) => {
    // Mark token used
    await tx.magicToken.update({
      where: { id: magicToken.id },
      data: { used: true, usedAt: new Date() },
    })

    // Create order (no facilityId — this is a participant order)
    const newOrder = await tx.order.create({
      data: {
        status: 'SUBMITTED',
        submittedAt: new Date(),
        participantId: magicToken.participantId,
        programmeId: magicToken.demandWindow!.programmeId,
        magicTokenId: magicToken.id,
        notes,
        lines: {
          create: [{ productId, quantityRequested: quantity }],
        },
      },
    })

    return newOrder
  })

  // Revalidate admin views so response rate updates immediately
  revalidatePath('/demand-windows')
  revalidatePath('/orders')
  revalidatePath('/dashboard')

  redirect(`/order/${token}/confirmed?ref=${order.orderRef}`)
}
```

- [ ] **Step 4: Create order confirmed screen**

Create `apps/web/app/order/[token]/confirmed/page.tsx`:

```tsx
export default function OrderConfirmedPage({
  searchParams,
}: {
  searchParams: { ref?: string }
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center" style={{ background: '#dcfce7' }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Order Placed</h1>
        <p className="text-sm text-gray-500 mb-4">
          Your stock order has been submitted to Batho Pele Group. You will be contacted when your delivery is dispatched.
        </p>
        {searchParams.ref && (
          <p className="text-xs font-mono text-gray-400 mb-6">Ref: {searchParams.ref}</p>
        )}
        <p className="text-xs text-gray-400">NHSCP · RT75-2025 · Batho Pele Group</p>
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/middleware.ts apps/web/app/order/
git commit -m "feat: add public magic-link order flow (/order/[token])"
```

---

## Task 8: POD Route

**Files:**
- Create: `apps/web/app/pod/[token]/page.tsx`
- Create: `apps/web/app/pod/[token]/actions.ts`
- Create: `apps/web/app/pod/[token]/confirmed/page.tsx`

POD tokens are created when an admin dispatches a demand window order. The delivery driver or receiving facility uses `/pod/[token]` to confirm receipt without logging in.

> **Note:** POD tokens are currently created manually by admins or via a future dispatch flow enhancement. For this sprint, the POD route handles tokens that already exist (e.g., seeded for testing or created by a future action). See dispatch action notes in `docs/decisions.md`.

- [ ] **Step 1: Create POD page**

Create `apps/web/app/pod/[token]/page.tsx`:

```tsx
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'
import { submitPod } from './actions'

export default async function PodPage({ params }: { params: { token: string } }) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token: params.token },
    include: {
      delivery: {
        include: {
          lines: { include: { product: true } },
          facility: true,
        },
      },
    },
  })

  if (!magicToken || magicToken.type !== 'POD') notFound()

  const valid = isTokenValid(magicToken)
  const delivery = magicToken.delivery
  const totalDispatched = delivery?.lines.reduce((s, l) => s + l.quantityDispatched, 0) ?? 0

  const submitWithToken = submitPod.bind(null, params.token)

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: '#0f172a' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className="text-lg font-bold" style={{ color: '#0f172a' }}>Confirm Delivery</h1>
          <p className="text-xs mt-1" style={{ color: '#64748b' }}>Proof of Delivery · NHSCP RT75-2025</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6" style={{ border: '1px solid #e2e8f0' }}>
          {!valid && (
            <div className="text-center py-6">
              <div className="text-4xl mb-3" aria-hidden="true">{magicToken.used ? '✅' : '⏰'}</div>
              <h2 className="font-semibold text-sm" style={{ color: '#0f172a' }}>
                {magicToken.used ? 'Already confirmed' : 'Link expired'}
              </h2>
              <p className="text-xs mt-2" style={{ color: '#64748b' }}>
                {magicToken.used
                  ? 'This delivery has already been confirmed. Thank you.'
                  : 'This POD link has expired. Please contact Batho Pele Group.'}
              </p>
            </div>
          )}

          {valid && delivery && (
            <form action={submitWithToken} className="space-y-5">
              {/* Delivery summary */}
              <div className="rounded-xl p-4" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: '#94a3b8' }}>Delivery Details</p>
                {delivery.facility && (
                  <p className="text-xs font-semibold" style={{ color: '#0f172a' }}>{delivery.facility.name}</p>
                )}
                {delivery.lines.map(l => (
                  <div key={l.id} className="flex justify-between mt-1">
                    <span className="text-xs" style={{ color: '#64748b' }}>{l.product.name}</span>
                    <span className="text-xs font-semibold font-mono" style={{ color: '#0f172a' }}>{l.quantityDispatched.toLocaleString()} units</span>
                  </div>
                ))}
                <p className="text-[10px] font-semibold mt-2 pt-2" style={{ color: '#475569', borderTop: '1px solid #e2e8f0' }}>
                  Total dispatched: {totalDispatched.toLocaleString()} units
                </p>
              </div>

              {/* Quantity received */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>
                  Quantity received (units) *
                </label>
                <input
                  name="quantityReceived"
                  type="number"
                  required
                  min={0}
                  defaultValue={totalDispatched}
                  className="w-full px-4 py-3 text-lg font-bold border-2 rounded-xl focus:outline-none"
                  style={{ borderColor: '#d1d5db', color: '#0f172a' }}
                />
              </div>

              {/* Condition */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>Stock Condition *</label>
                <select name="condition" required className="w-full px-3 py-2.5 text-sm border-2 rounded-xl" style={{ borderColor: '#d1d5db' }}>
                  <option value="Good">Good — all units intact</option>
                  <option value="Minor damage">Minor damage — mostly usable</option>
                  <option value="Significant damage">Significant damage — units affected</option>
                </select>
              </div>

              {/* Signee */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>Your Name (receiver) *</label>
                <input
                  name="signeeName"
                  type="text"
                  required
                  placeholder="Full name of person receiving"
                  className="w-full px-3 py-2.5 text-sm border-2 rounded-xl focus:outline-none"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>Notes (optional)</label>
                <textarea
                  name="podNotes"
                  rows={2}
                  placeholder="Any issues or comments…"
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 text-sm font-bold rounded-xl text-white"
                style={{ background: '#0f172a' }}
              >
                Confirm Receipt →
              </button>

              <p className="text-[10px] text-center" style={{ color: '#94a3b8' }}>
                By submitting you confirm receipt of the above stock on behalf of your facility.
              </p>
            </form>
          )}

          {valid && !delivery && (
            <div className="text-center py-6">
              <p className="text-sm text-gray-500">Delivery details not found. Contact Batho Pele Group.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create submitPod server action**

Create `apps/web/app/pod/[token]/actions.ts`:

```typescript
'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'

export async function submitPod(token: string, formData: FormData) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token },
    include: { delivery: { include: { lines: true } } },
  })

  if (!magicToken || magicToken.type !== 'POD') throw new Error('Invalid POD link')
  if (!isTokenValid(magicToken)) throw new Error('This POD link has expired or already been used')
  if (!magicToken.delivery) throw new Error('Delivery not found')

  const signeeName = formData.get('signeeName') as string
  const condition = formData.get('condition') as string
  const quantityReceivedRaw = formData.get('quantityReceived') as string
  const podNotes = (formData.get('podNotes') as string) || null

  if (!signeeName) throw new Error('Signee name is required')

  const quantityReceived = parseInt(quantityReceivedRaw, 10)
  if (isNaN(quantityReceived) || quantityReceived < 0) throw new Error('Enter the quantity received')

  await prisma.$transaction(async (tx) => {
    // Mark token used
    await tx.magicToken.update({
      where: { id: magicToken.id },
      data: { used: true, usedAt: new Date() },
    })

    // Update delivery to DELIVERED
    await tx.delivery.update({
      where: { id: magicToken.deliveryId! },
      data: {
        status: 'DELIVERED',
        podSigneeName: signeeName,
        podSignedAt: new Date(),
        podNotes: `Condition: ${condition}. ${podNotes ?? ''}`.trim(),
      },
    })

    // Update first delivery line with quantity received
    if (magicToken.delivery!.lines.length > 0) {
      await tx.deliveryLine.update({
        where: { id: magicToken.delivery!.lines[0].id },
        data: { quantityReceived },
      })
    }
  })

  revalidatePath('/deliveries')
  redirect(`/pod/${token}/confirmed`)
}
```

- [ ] **Step 3: Create POD confirmed screen**

Create `apps/web/app/pod/[token]/confirmed/page.tsx`:

```tsx
export default function PodConfirmedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center" style={{ background: '#0f172a' }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Delivery Confirmed</h1>
        <p className="text-sm text-gray-500 mb-6">
          Thank you. Your proof of delivery has been recorded. Batho Pele Group has been notified.
        </p>
        <p className="text-xs text-gray-400">NHSCP · RT75-2025 · Batho Pele Group</p>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/pod/
git commit -m "feat: add public POD magic-link flow (/pod/[token])"
```

---

## Task 9: DashboardNav Update

**Files:**
- Modify: `apps/web/components/DashboardNav.tsx`

- [ ] **Step 1: Add Participants and Demand Windows to NAV_SECTIONS**

In `apps/web/components/DashboardNav.tsx`, find the `NAV_SECTIONS` array. Add a new section after the existing `Operations` section:

```typescript
  {
    label: 'Demand',
    items: [
      { href: '/participants',    label: 'Participants',    icon: ParticipantsIcon  },
      { href: '/demand-windows',  label: 'Demand Windows',  icon: WindowIcon        },
    ],
  },
```

Add the two icon components. These should be added alongside the existing icon components in the file:

```typescript
function ParticipantsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function WindowIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="9" y1="21" x2="9" y2="9" />
    </svg>
  )
}
```

- [ ] **Step 2: Run tests**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/.worktrees/sprint4-demand-windows/apps/web
pnpm test
```

Expected: all token tests still pass.

- [ ] **Step 3: Commit**

```bash
git add apps/web/components/DashboardNav.tsx
git commit -m "feat: add Participants + Demand Windows to dashboard nav"
```

---

## Task 10: Update Progress Docs

**Files:**
- Modify: `docs/progress.md`
- Modify: `docs/session-handoff.md`

- [ ] **Step 1: Update progress.md**

Add the following section to `docs/progress.md` under `## Completed`:

```markdown
### Sprint 4 — Demand Windows (2026-05-05)

#### Schema
- [x] Participant model (Province/District, contactEmail, contactPhone, active)
- [x] DemandWindow model (linked to declaration, notifyLevel, closesAt, totalAvailable)
- [x] MagicToken model (ORDER and POD types, single-use, hard-expire)
- [x] Order.facilityId made nullable (participant orders have no facilityId)
- [x] Order.participantId + Order.magicTokenId added
- [x] Delivery.magicTokens back-relation added
- [x] Migration: 20260505000000_demand_windows

#### Infrastructure
- [x] Vitest test runner added to apps/web
- [x] Token utilities (generateToken, isTokenValid, isTokenExpired, tokenExpiresAt, podTokenExpiresAt) with 9 passing tests

#### Participants Management
- [x] /participants — list with type, province, order count, active toggle
- [x] /participants/new — add province or district participant with contact info

#### Demand Windows
- [x] /demand-windows — list with response rate progress bar
- [x] /demand-windows/new — open window, select declaration + programme + notify level
- [x] /demand-windows/[id] — response tracking (ISR 60s), per-participant ordered/pending status
- [x] createDemandWindow action — creates window + one MagicToken per participant + sends Resend email + WhatsApp stub
- [x] closeDemandWindow action

#### Public Routes (no login)
- [x] /order/[token] — magic link order form (2-step: quantity + submit)
- [x] /order/[token]/confirmed — order confirmation screen
- [x] /pod/[token] — digital proof of delivery form (signee name, qty received, condition)
- [x] /pod/[token]/confirmed — POD confirmation screen
- [x] Middleware updated: /order/* and /pod/* are public routes
```

- [ ] **Step 2: Update session-handoff.md**

Replace `docs/session-handoff.md` content with:

```markdown
# Session Handoff

## State as of 2026-05-05 (Sprint 4)

### Dev Server
- Runs on port 3000: `pnpm --filter web dev`
- Login: `admin@bathopele.co.za` / `NhscpAdmin2025!`
- Supplier portal: `supplier@promed.co.za` / `PromedSupplier2025!`

### What Was Just Completed (Sprint 4)
- Schema: Participant, DemandWindow, MagicToken models added
- Migration: `20260505000000_demand_windows` (apply via psql)
- Vitest added with token utility tests
- /participants — manage provinces/districts that receive demand window notifications
- /demand-windows — create ordering windows, track response rate in real-time
- /order/[token] — public magic-link ordering (no login) for participants
- /pod/[token] — public digital POD signing for delivery confirmation

### Critical Config Notes
- DATABASE_URL: port 6543 with `?pgbouncer=true`
- DIRECT_URL: port 5432 (for migrations and seeding)
- RESEND_API_KEY: needed for email notifications (optional in dev)
- NEXT_PUBLIC_APP_URL: set to production URL for magic link emails

### Recommended Next Steps

**A. Seed participants** — add 9 province participants (one per SA province) and district participants via /participants/new or a seed script.

**B. Test the full flow** — advance a declaration to SABS_PASSED_TRANSIT, open a demand window at /demand-windows/new, click the magic link to place an order.

**C. Dispatch + POD integration** — modify dispatchOrder action to create a POD MagicToken on the delivery so that the /pod/[token] route receives real tokens.

**D. Bulk participant import** — CSV upload for all 52 districts.

**E. Demand window analytics** — aggregate units requested vs available, per-province breakdown.
```

- [ ] **Step 3: Commit**

```bash
git add docs/progress.md docs/session-handoff.md
git commit -m "docs: update progress and handoff for Sprint 4"
```

---

## Self-Review

### Spec Coverage

| Requirement | Task |
|-------------|------|
| Participant model (Province/District) | Task 1 |
| DemandWindow model | Task 1 |
| MagicToken (ORDER + POD) | Task 1 |
| Order.facilityId nullable | Task 1 |
| Migration SQL | Task 1 |
| Vitest setup | Task 2 |
| Token utilities + tests | Task 3 |
| Notifications (Resend + WhatsApp stub) | Task 4 |
| Participants list + create + toggle | Task 5 |
| Demand window list + create + close | Task 6 |
| Response tracking detail page | Task 6 |
| Public order route | Task 7 |
| Public POD route | Task 8 |
| Middleware public route allowlist | Task 7 |
| DashboardNav update | Task 9 |

### Type Consistency Checks

- `generateToken()` returns `string` — used in Task 6 `actions.ts` ✓
- `isTokenValid(token: { used: boolean; expiresAt: Date })` — MagicToken shape matches ✓
- `tokenExpiresAt(windowClosesAt: Date): Date` — used in Task 6 `actions.ts` ✓
- `podTokenExpiresAt(): Date` — available for future dispatch action ✓
- `submitOrder(token: string, formData: FormData)` — bound with `.bind(null, params.token)` ✓
- `submitPod(token: string, formData: FormData)` — same pattern ✓
- `createDemandWindow` / `closeDemandWindow` / `createParticipant` / `toggleParticipant` all take `FormData` ✓

### No Placeholders

- All form fields have `name` attributes ✓
- All server actions validate inputs before DB writes ✓
- All redirect paths point to real routes ✓
- Migration SQL covers all new tables and relations ✓
