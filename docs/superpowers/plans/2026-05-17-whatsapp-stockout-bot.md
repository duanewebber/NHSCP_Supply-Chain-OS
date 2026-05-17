# WhatsApp Stockout Bot — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable participants to flag stockouts via a single WhatsApp message; system logs the alert, auto-replies with reference + ETA, fires manager WhatsApp, and surfaces open alerts on the dashboard with one-click resolve.

**Architecture:** Stateless Twilio inbound webhook at `/api/v1/whatsapp/inbound` parses a "power format" message, writes a `StockoutAlert` record, sends two WhatsApp messages (participant reply via TwiML, manager alert via REST), and returns 200. Dashboard shows open alerts in a new server component, resolved via a server action.

**Tech Stack:** Next.js 14 App Router, Prisma (postgres/supabase), Twilio (raw fetch, no SDK), Node.js `crypto` for HMAC-SHA1 signature validation, Vitest for unit tests.

---

## File Map

| File | Change | Responsibility |
|---|---|---|
| `packages/database/prisma/schema.prisma` | Modify | Add `StockoutAlert` model, enums, `Programme.managerPhone` |
| `packages/database/prisma/migrations/20260517000000_stockout_alerts/migration.sql` | Create | Raw SQL for the migration |
| `apps/web/lib/whatsapp-parser.ts` | Create | Pure function: parse intent + urgency + product + facility from raw message |
| `apps/web/lib/__tests__/whatsapp-parser.test.ts` | Create | Unit tests for parser |
| `apps/web/lib/stockout.ts` | Create | `createStockoutAlert()`, `resolveStockoutAlert()`, `generateReferenceNumber()` |
| `apps/web/lib/__tests__/stockout.test.ts` | Create | Unit tests for `generateReferenceNumber` |
| `apps/web/app/api/v1/whatsapp/inbound/route.ts` | Create | POST webhook: validate sig, identify participant, parse, respond |
| `apps/web/app/(dashboard)/dashboard/StockoutAlertsPanel.tsx` | Create | Server component: open alert list |
| `apps/web/app/(dashboard)/dashboard/actions.ts` | Create | `resolveStockoutAlert` server action |
| `apps/web/app/(dashboard)/dashboard/page.tsx` | Modify | Import + render `StockoutAlertsPanel`, fetch alert data |
| `apps/web/app/(dashboard)/programmes/[id]/page.tsx` | Modify | Add `managerPhone` display row |

---

## Task 1: Schema migration — StockoutAlert + Programme.managerPhone

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create: `packages/database/prisma/migrations/20260517000000_stockout_alerts/migration.sql`

- [ ] **Step 1: Add enums and model to schema.prisma**

In `packages/database/prisma/schema.prisma`, add the following **after** the existing `MagicTokenType` enum:

```prisma
enum StockoutUrgency {
  CRITICAL
  URGENT
  NORMAL

  @@schema("public")
}

enum StockoutStatus {
  OPEN
  ACKNOWLEDGED
  RESOLVED

  @@schema("public")
}
```

Add the following **after** the `MagicToken` model:

```prisma
model StockoutAlert {
  id              String          @id @default(cuid())
  referenceNumber String          @unique
  participantId   String
  productId       String?
  facilityId      String?
  rawMessage      String
  parsedProduct   String?
  parsedFacility  String?
  urgency         StockoutUrgency @default(NORMAL)
  status          StockoutStatus  @default(OPEN)
  resolvedAt      DateTime?
  resolvedBy      String?
  notes           String?
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt

  participant Participant     @relation(fields: [participantId], references: [id])
  product     Product?        @relation(fields: [productId], references: [id])
  facility    HealthFacility? @relation(fields: [facilityId], references: [id])

  @@index([status])
  @@index([participantId])
  @@schema("public")
}
```

Add `managerPhone String?` to the `Programme` model (after `currency`):

```prisma
  managerPhone  String?
```

Add the reverse relation to `Participant` model (after `magicTokens MagicToken[]`):

```prisma
  stockoutAlerts StockoutAlert[]
```

Add the reverse relation to `Product` model (after its last relation):

```prisma
  stockoutAlerts StockoutAlert[]
```

Add the reverse relation to `HealthFacility` model (after its last relation):

```prisma
  stockoutAlerts StockoutAlert[]
```

- [ ] **Step 2: Create the migration SQL file**

Create directory `packages/database/prisma/migrations/20260517000000_stockout_alerts/` and write `migration.sql`:

```sql
-- Create enums
CREATE TYPE "public"."StockoutUrgency" AS ENUM ('CRITICAL', 'URGENT', 'NORMAL');
CREATE TYPE "public"."StockoutStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');

-- Create StockoutAlert table
CREATE TABLE "public"."StockoutAlert" (
  "id"              TEXT NOT NULL,
  "referenceNumber" TEXT NOT NULL,
  "participantId"   TEXT NOT NULL,
  "productId"       TEXT,
  "facilityId"      TEXT,
  "rawMessage"      TEXT NOT NULL,
  "parsedProduct"   TEXT,
  "parsedFacility"  TEXT,
  "urgency"         "public"."StockoutUrgency" NOT NULL DEFAULT 'NORMAL',
  "status"          "public"."StockoutStatus" NOT NULL DEFAULT 'OPEN',
  "resolvedAt"      TIMESTAMP(3),
  "resolvedBy"      TEXT,
  "notes"           TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StockoutAlert_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StockoutAlert_referenceNumber_key" ON "public"."StockoutAlert"("referenceNumber");
CREATE INDEX "StockoutAlert_status_idx" ON "public"."StockoutAlert"("status");
CREATE INDEX "StockoutAlert_participantId_idx" ON "public"."StockoutAlert"("participantId");

ALTER TABLE "public"."StockoutAlert"
  ADD CONSTRAINT "StockoutAlert_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "public"."Participant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."StockoutAlert"
  ADD CONSTRAINT "StockoutAlert_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "public"."Product"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."StockoutAlert"
  ADD CONSTRAINT "StockoutAlert_facilityId_fkey"
  FOREIGN KEY ("facilityId") REFERENCES "public"."HealthFacility"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Add managerPhone to Programme
ALTER TABLE "public"."Programme" ADD COLUMN "managerPhone" TEXT;
```

- [ ] **Step 3: Apply the migration**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP
pnpm --dir packages/database db:push
```

Or via Supabase MCP if available. Expected: no errors, tables created.

- [ ] **Step 4: Regenerate Prisma client**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP
pnpm --dir packages/database generate
```

Expected: `✔ Generated Prisma Client`

- [ ] **Step 5: Commit**

```bash
git add packages/database/prisma/schema.prisma packages/database/prisma/migrations/20260517000000_stockout_alerts/
git commit -m "feat: add StockoutAlert schema + Programme.managerPhone"
```

---

## Task 2: WhatsApp message parser

**Files:**
- Create: `apps/web/lib/whatsapp-parser.ts`
- Create: `apps/web/lib/__tests__/whatsapp-parser.test.ts`

- [ ] **Step 1: Write failing tests**

Create `apps/web/lib/__tests__/whatsapp-parser.test.ts`:

```typescript
// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { parseMessage } from '../whatsapp-parser'

const PRODUCTS = ['Male Condoms', 'Female Condoms', 'Male Condoms Type 1']
const FACILITIES = ['Khayelitsha CHC', 'Site B Clinic', 'Mitchells Plain CHC']

describe('parseMessage', () => {
  it('parses full power format with CRITICAL urgency', () => {
    const result = parseMessage('STOCKOUT male condoms Khayelitsha CHC CRITICAL', PRODUCTS, FACILITIES)
    expect(result).toEqual({
      intent: 'STOCKOUT',
      product: 'Male Condoms',
      facility: 'Khayelitsha CHC',
      urgency: 'CRITICAL',
    })
  })

  it('parses URGENT urgency', () => {
    const result = parseMessage('STOCKOUT female condoms Site B Clinic URGENT', PRODUCTS, FACILITIES)
    expect(result).toEqual({
      intent: 'STOCKOUT',
      product: 'Female Condoms',
      facility: 'Site B Clinic',
      urgency: 'URGENT',
    })
  })

  it('defaults to NORMAL urgency when not specified', () => {
    const result = parseMessage('STOCKOUT male condoms Mitchells Plain CHC', PRODUCTS, FACILITIES)
    expect(result).toEqual({
      intent: 'STOCKOUT',
      product: 'Male Condoms',
      facility: 'Mitchells Plain CHC',
      urgency: 'NORMAL',
    })
  })

  it('handles OUT as intent keyword', () => {
    const result = parseMessage('OUT male condoms Site B Clinic', PRODUCTS, FACILITIES)
    expect(result.intent).toBe('STOCKOUT')
    expect(result.product).toBe('Male Condoms')
  })

  it('is case-insensitive for intent and product', () => {
    const result = parseMessage('stockout Male Condoms Khayelitsha CHC', PRODUCTS, FACILITIES)
    expect(result.intent).toBe('STOCKOUT')
    expect(result.product).toBe('Male Condoms')
  })

  it('returns null product when product not in list', () => {
    const result = parseMessage('STOCKOUT xyz unknown Khayelitsha CHC', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBeNull()
  })

  it('returns raw facility string when facility not matched', () => {
    const result = parseMessage('STOCKOUT male condoms Unknown Clinic URGENT', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBe('Male Condoms')
    expect(result.facility).toBe('unknown clinic')
  })

  it('returns HELP intent for HELP message', () => {
    expect(parseMessage('HELP', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
    expect(parseMessage('help', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
  })

  it('returns UNKNOWN intent for unrecognised messages', () => {
    expect(parseMessage('hello there how are you', PRODUCTS, FACILITIES)).toEqual({ intent: 'UNKNOWN' })
    expect(parseMessage('when is my delivery', PRODUCTS, FACILITIES)).toEqual({ intent: 'UNKNOWN' })
  })

  it('handles bare STOCKOUT with no product or facility', () => {
    const result = parseMessage('STOCKOUT', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBeNull()
    expect(result.facility).toBeNull()
    expect(result.urgency).toBe('NORMAL')
  })

  it('prefers longer product name match', () => {
    // "Male Condoms Type 1" should beat "Male Condoms"
    const result = parseMessage('STOCKOUT male condoms type 1 Site B Clinic', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBe('Male Condoms Type 1')
    expect(result.facility).toBe('Site B Clinic')
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm test -- lib/__tests__/whatsapp-parser.test.ts
```

Expected: FAIL — `Cannot find module '../whatsapp-parser'`

- [ ] **Step 3: Implement the parser**

Create `apps/web/lib/whatsapp-parser.ts`:

```typescript
export type StockoutUrgency = 'CRITICAL' | 'URGENT' | 'NORMAL'

export type ParseResult =
  | { intent: 'STOCKOUT'; product: string | null; facility: string | null; urgency: StockoutUrgency }
  | { intent: 'HELP' }
  | { intent: 'UNKNOWN' }

const STOCKOUT_TRIGGERS = ['stockout', 'stock out', 'out']
const HELP_TRIGGERS = ['help', 'hi', 'hello', '?']
const URGENCY_KEYWORDS: [string, StockoutUrgency][] = [
  ['critical', 'CRITICAL'],
  ['urgent', 'URGENT'],
  ['low', 'NORMAL'],
]

/**
 * Parse an inbound WhatsApp message into a structured intent.
 *
 * @param body        Raw message text from Twilio
 * @param productNames Active product names from DB (used for splitting product vs facility)
 * @param facilityNames Active facility names from DB (used for fuzzy facility match)
 */
export function parseMessage(
  body: string,
  productNames: string[],
  facilityNames: string[]
): ParseResult {
  const lower = body.trim().toLowerCase()

  // --- Intent detection ---
  const isHelp = HELP_TRIGGERS.some((t) => lower === t || lower.startsWith(t + ' '))
  const isStockout = STOCKOUT_TRIGGERS.some((t) => lower.startsWith(t + ' ') || lower === t)

  if (isHelp && !isStockout) return { intent: 'HELP' }
  if (!isStockout) return { intent: 'UNKNOWN' }

  // Strip intent keyword from start (try longest first)
  let remainder = lower
  const sortedTriggers = [...STOCKOUT_TRIGGERS].sort((a, b) => b.length - a.length)
  for (const trigger of sortedTriggers) {
    if (remainder.startsWith(trigger + ' ')) {
      remainder = remainder.slice(trigger.length).trim()
      break
    } else if (remainder === trigger) {
      remainder = ''
      break
    }
  }

  // --- Urgency extraction ---
  let urgency: StockoutUrgency = 'NORMAL'
  for (const [keyword, level] of URGENCY_KEYWORDS) {
    const idx = remainder.indexOf(keyword)
    if (idx !== -1) {
      urgency = level
      remainder = (remainder.slice(0, idx) + remainder.slice(idx + keyword.length)).trim()
      break
    }
  }

  if (!remainder) return { intent: 'STOCKOUT', product: null, facility: null, urgency }

  // --- Product extraction (longest match wins) ---
  let product: string | null = null
  const sortedProducts = [...productNames].sort((a, b) => b.length - a.length)
  for (const name of sortedProducts) {
    const nameLower = name.toLowerCase()
    const idx = remainder.indexOf(nameLower)
    if (idx !== -1) {
      product = name // preserve DB casing
      remainder = (remainder.slice(0, idx) + remainder.slice(idx + nameLower.length)).trim()
      break
    }
  }

  // --- Facility extraction (what's left; fuzzy match or raw string) ---
  const rawFacility = remainder.trim() || null
  let facility: string | null = rawFacility

  if (rawFacility) {
    const sortedFacilities = [...facilityNames].sort((a, b) => b.length - a.length)
    for (const name of sortedFacilities) {
      const nameLower = name.toLowerCase()
      if (nameLower.includes(rawFacility) || rawFacility.includes(nameLower.split(' ')[0])) {
        facility = name // preserve DB casing
        break
      }
    }
  }

  return { intent: 'STOCKOUT', product, facility, urgency }
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm test -- lib/__tests__/whatsapp-parser.test.ts
```

Expected: all 11 tests PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/lib/whatsapp-parser.ts apps/web/lib/__tests__/whatsapp-parser.test.ts
git commit -m "feat: add WhatsApp message parser with intent/urgency/product/facility extraction"
```

---

## Task 3: Stockout lib — createStockoutAlert + resolveStockoutAlert

**Files:**
- Create: `apps/web/lib/stockout.ts`
- Create: `apps/web/lib/__tests__/stockout.test.ts`

- [ ] **Step 1: Write failing tests for generateReferenceNumber**

Create `apps/web/lib/__tests__/stockout.test.ts`:

```typescript
// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { generateReferenceNumber } from '../stockout'

describe('generateReferenceNumber', () => {
  it('formats reference as SO-YYYYMMDD-XXXX', () => {
    const date = new Date('2026-05-17T10:00:00Z')
    expect(generateReferenceNumber(date, 0)).toBe('SO-20260517-0001')
  })

  it('increments sequence based on existing count', () => {
    const date = new Date('2026-05-17T10:00:00Z')
    expect(generateReferenceNumber(date, 5)).toBe('SO-20260517-0006')
  })

  it('zero-pads sequence to 4 digits', () => {
    const date = new Date('2026-01-01T00:00:00Z')
    expect(generateReferenceNumber(date, 0)).toBe('SO-20260101-0001')
  })

  it('handles sequence above 9999 without truncating', () => {
    const date = new Date('2026-05-17T10:00:00Z')
    expect(generateReferenceNumber(date, 9999)).toBe('SO-20260517-10000')
  })

  it('pads single-digit month and day', () => {
    const date = new Date('2026-03-05T10:00:00Z')
    expect(generateReferenceNumber(date, 2)).toBe('SO-20260305-0003')
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm test -- lib/__tests__/stockout.test.ts
```

Expected: FAIL — `Cannot find module '../stockout'`

- [ ] **Step 3: Implement stockout.ts**

Create `apps/web/lib/stockout.ts`:

```typescript
import { prisma } from '@/lib/prisma'
import { sendWhatsApp } from '@/lib/whatsapp'
import type { StockoutUrgency } from '@/lib/whatsapp-parser'

/**
 * Generate a stockout alert reference number.
 * Format: SO-YYYYMMDD-XXXX (sequence is today's count + 1, zero-padded to 4 digits)
 */
export function generateReferenceNumber(date: Date, existingCountToday: number): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  const seq = String(existingCountToday + 1).padStart(4, '0')
  return `SO-${y}${m}${d}-${seq}`
}

const ETA_LABEL: Record<StockoutUrgency, string> = {
  CRITICAL: '4 hours',
  URGENT: '24 hours',
  NORMAL: '48 hours',
}

const MANAGER_PREFIX: Record<StockoutUrgency, string> = {
  CRITICAL: '🚨 CRITICAL stockout reported',
  URGENT: '⚠️ URGENT stockout reported',
  NORMAL: '📋 Stockout reported',
}

/**
 * Create a stockout alert from a parsed inbound WhatsApp message.
 * Performs DB fuzzy match for product and facility, writes the record,
 * and returns the participant reply message string (for wrapping in TwiML).
 * Also fires a manager WhatsApp alert if Programme.managerPhone is set.
 */
export async function createStockoutAlert(
  participantId: string,
  rawMessage: string,
  parsed: { product: string | null; facility: string | null; urgency: StockoutUrgency }
): Promise<string> {
  // DB fuzzy match
  const productRecord = parsed.product
    ? await prisma.product.findFirst({
        where: { name: { contains: parsed.product, mode: 'insensitive' }, active: true },
      })
    : null

  const facilityRecord = parsed.facility
    ? await prisma.healthFacility.findFirst({
        where: { name: { contains: parsed.facility, mode: 'insensitive' }, active: true },
      })
    : null

  // Generate reference number
  const now = new Date()
  const dateStr = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`
  const countToday = await prisma.stockoutAlert.count({
    where: { referenceNumber: { startsWith: `SO-${dateStr}-` } },
  })
  const referenceNumber = generateReferenceNumber(now, countToday)

  // Write alert
  await prisma.stockoutAlert.create({
    data: {
      referenceNumber,
      participantId,
      productId: productRecord?.id ?? null,
      facilityId: facilityRecord?.id ?? null,
      rawMessage,
      parsedProduct: parsed.product,
      parsedFacility: parsed.facility,
      urgency: parsed.urgency,
      status: 'OPEN',
    },
  })

  // Build participant reply
  const eta = ETA_LABEL[parsed.urgency]
  const replyLines: string[] = [`✅ Stockout logged. Ref: ${referenceNumber}`]
  if (productRecord) {
    replyLines.push(`Product: ${productRecord.name}`)
  } else if (parsed.product) {
    replyLines.push(`Product: ${parsed.product} (unverified — we'll check)`)
  }
  if (facilityRecord) {
    replyLines.push(`Facility: ${facilityRecord.name}`)
  } else if (parsed.facility) {
    replyLines.push(`Facility: ${parsed.facility} (unverified — we'll check)`)
  }
  replyLines.push(`Urgency: ${parsed.urgency}`)
  replyLines.push(`Expected response: ${eta}`)
  replyLines.push(``)
  replyLines.push(`Reply HELP for commands.`)

  // Manager alert (best-effort, never throws)
  try {
    const programme = await prisma.programme.findFirst({ where: { status: 'ACTIVE' } })
    if (programme?.managerPhone) {
      const participant = await prisma.participant.findUnique({ where: { id: participantId } })
      const managerMsg = [
        MANAGER_PREFIX[parsed.urgency],
        ``,
        `Ref: ${referenceNumber}`,
        `Product: ${productRecord?.name ?? parsed.product ?? 'unknown'}`,
        `Facility: ${facilityRecord?.name ?? parsed.facility ?? 'unknown'}`,
        `Reported by: ${participant?.name ?? 'Unknown participant'}`,
        `Time: ${now.toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', dateStyle: 'medium', timeStyle: 'short' })}`,
        ``,
        `Review: https://nhscp.co.za/dashboard`,
      ].join('\n')
      await sendWhatsApp(programme.managerPhone, managerMsg)
    } else {
      console.warn('[stockout] No active programme with managerPhone — skipping manager alert')
    }
  } catch (err) {
    console.error('[stockout] Manager alert failed:', err)
  }

  return replyLines.join('\n')
}

/**
 * Resolve a stockout alert and notify the participant.
 */
export async function resolveStockoutAlert(id: string, resolvedBy: string): Promise<void> {
  const alert = await prisma.stockoutAlert.update({
    where: { id },
    data: { status: 'RESOLVED', resolvedAt: new Date(), resolvedBy },
    include: { participant: true },
  })

  const msg = [
    `✅ Ref ${alert.referenceNumber} has been resolved.`,
    `Contact your programme coordinator with any questions.`,
  ].join('\n')

  await sendWhatsApp(alert.participant.contactPhone, msg)
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm test -- lib/__tests__/stockout.test.ts
```

Expected: 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/lib/stockout.ts apps/web/lib/__tests__/stockout.test.ts
git commit -m "feat: add stockout lib (createStockoutAlert, resolveStockoutAlert, generateReferenceNumber)"
```

---

## Task 4: Inbound webhook

**Files:**
- Create: `apps/web/app/api/v1/whatsapp/inbound/route.ts`

- [ ] **Step 1: Create the webhook route**

Create directory `apps/web/app/api/v1/whatsapp/inbound/` and write `route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { prisma } from '@/lib/prisma'
import { normaliseSaPhone } from '@/lib/whatsapp'
import { parseMessage } from '@/lib/whatsapp-parser'
import { createStockoutAlert } from '@/lib/stockout'

/**
 * Validate X-Twilio-Signature using HMAC-SHA1.
 * https://www.twilio.com/docs/usage/webhooks/webhooks-security
 */
function validateTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
  signature: string
): boolean {
  const sortedKeys = Object.keys(params).sort()
  const paramStr = sortedKeys.map((k) => k + params[k]).join('')
  const toSign = url + paramStr
  const expected = createHmac('sha1', authToken).update(toSign).digest('base64')
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  } catch {
    return false
  }
}

/** Wrap a message string in TwiML for Twilio to send back to the user. */
function twiml(message: string): NextResponse {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${message}</Message></Response>`
  return new NextResponse(xml, {
    status: 200,
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  })
}

const HELP_REPLY = [
  'NHSCP Bot — commands:',
  '• STOCKOUT [product] [facility] [CRITICAL/URGENT]',
  '  e.g. STOCKOUT male condoms Khayelitsha CHC URGENT',
  '• HELP — show this message',
].join('\n')

export async function POST(request: NextRequest) {
  // --- Twilio signature validation ---
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const webhookUrl = process.env.TWILIO_WEBHOOK_URL

  if (authToken && webhookUrl) {
    const signature = request.headers.get('x-twilio-signature') ?? ''
    const formData = await request.formData()
    const params: Record<string, string> = {}
    formData.forEach((value, key) => { params[key] = String(value) })

    if (!validateTwilioSignature(authToken, webhookUrl, params, signature)) {
      return new NextResponse('Forbidden', { status: 403 })
    }

    const from: string = params['From'] ?? ''
    const body: string = params['Body'] ?? ''
    return await handleMessage(from, body)
  }

  // Signature validation skipped (env vars not set — dev/test only)
  const formData = await request.formData()
  const from = String(formData.get('From') ?? '')
  const body = String(formData.get('Body') ?? '')
  return await handleMessage(from, body)
}

async function handleMessage(from: string, body: string): Promise<NextResponse> {
  // Strip "whatsapp:" prefix that Twilio adds
  const rawPhone = from.replace(/^whatsapp:/i, '')
  const phone = normaliseSaPhone(rawPhone)

  if (!phone) {
    return twiml("You're not registered with NHSCP. Contact your programme coordinator.")
  }

  // Identify participant by phone number
  const participant = await prisma.participant.findFirst({
    where: { contactPhone: phone, active: true },
  })

  if (!participant) {
    return twiml("You're not registered with NHSCP. Contact your programme coordinator.")
  }

  // Fetch product and facility names for parsing
  const [products, facilities] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, select: { name: true } }),
    prisma.healthFacility.findMany({ where: { active: true }, select: { name: true } }),
  ])

  const productNames = products.map((p) => p.name)
  const facilityNames = facilities.map((f) => f.name)

  const parsed = parseMessage(body, productNames, facilityNames)

  if (parsed.intent === 'HELP') {
    return twiml(HELP_REPLY)
  }

  if (parsed.intent === 'UNKNOWN') {
    return twiml('Not understood. Reply HELP for available commands.')
  }

  // STOCKOUT intent
  const replyMessage = await createStockoutAlert(participant.id, body, {
    product: parsed.product,
    facility: parsed.facility,
    urgency: parsed.urgency,
  })

  return twiml(replyMessage)
}
```

- [ ] **Step 2: Verify the route compiles (build check)**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm build 2>&1 | grep -E "error|Error|compiled" | head -10
```

Expected: `✓ Compiled successfully` (or only the known ETIMEDOUT trace error, which is non-fatal)

- [ ] **Step 3: Manual smoke test (dev server)**

Start the dev server (in a terminal, not via Claude):
```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm dev
```

Then send a test POST (skip sig validation in dev since env vars may not be set):
```bash
curl -X POST http://localhost:3000/api/v1/whatsapp/inbound \
  -d "From=whatsapp:+27821234567&Body=HELP" \
  -H "Content-Type: application/x-www-form-urlencoded"
```

Expected response:
```xml
<?xml version="1.0" encoding="UTF-8"?><Response><Message>NHSCP Bot — commands:
• STOCKOUT [product] [facility] [CRITICAL/URGENT]
  e.g. STOCKOUT male condoms Khayelitsha CHC URGENT
• HELP — show this message</Message></Response>
```

Test unknown sender:
```bash
curl -X POST http://localhost:3000/api/v1/whatsapp/inbound \
  -d "From=whatsapp:+27999999999&Body=STOCKOUT male condoms Site B URGENT" \
  -H "Content-Type: application/x-www-form-urlencoded"
```

Expected: TwiML with "not registered" message.

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/api/v1/whatsapp/inbound/route.ts
git commit -m "feat: add WhatsApp inbound webhook with Twilio signature validation"
```

---

## Task 5: Dashboard — StockoutAlertsPanel + resolve server action

**Files:**
- Create: `apps/web/app/(dashboard)/dashboard/StockoutAlertsPanel.tsx`
- Create: `apps/web/app/(dashboard)/dashboard/actions.ts`
- Modify: `apps/web/app/(dashboard)/dashboard/page.tsx`

- [ ] **Step 1: Create the server action**

Create `apps/web/app/(dashboard)/dashboard/actions.ts`:

```typescript
'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { resolveStockoutAlert as resolveAlert } from '@/lib/stockout'

export async function resolveStockoutAlert(id: string): Promise<void> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorised')

  await resolveAlert(id, user.email ?? user.id)
  revalidatePath('/dashboard')
}
```

- [ ] **Step 2: Create the StockoutAlertsPanel component**

Create `apps/web/app/(dashboard)/dashboard/StockoutAlertsPanel.tsx`:

```typescript
'use client'

import { useTransition } from 'react'
import { resolveStockoutAlert } from './actions'

type Alert = {
  id: string
  referenceNumber: string
  urgency: 'CRITICAL' | 'URGENT' | 'NORMAL'
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'
  parsedProduct: string | null
  parsedFacility: string | null
  product: { name: string } | null
  facility: { name: string } | null
  participant: { name: string }
  createdAt: Date
}

const URGENCY_BADGE: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  CRITICAL: { label: 'CRITICAL', color: '#dc2626', bg: '#fef2f2', icon: '🚨' },
  URGENT:   { label: 'URGENT',   color: '#d97706', bg: '#fffbeb', icon: '⚠️' },
  NORMAL:   { label: 'NORMAL',   color: '#64748b', bg: '#f1f5f9', icon: '📋' },
}

function timeAgo(date: Date): string {
  const diffMs = Date.now() - new Date(date).getTime()
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  const diffHrs = Math.floor(diffMins / 60)
  if (diffHrs < 24) return `${diffHrs}h ago`
  return `${Math.floor(diffHrs / 24)}d ago`
}

function AlertRow({ alert }: { alert: Alert }) {
  const [pending, startTransition] = useTransition()
  const badge = URGENCY_BADGE[alert.urgency] ?? URGENCY_BADGE.NORMAL
  const productName = alert.product?.name ?? alert.parsedProduct ?? 'Unknown product'
  const facilityName = alert.facility?.name ?? alert.parsedFacility ?? 'Unknown facility'

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        padding: '12px 0',
        borderBottom: '1px solid #f1f5f9',
      }}
    >
      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
        <span
          style={{
            fontSize: '10px',
            fontWeight: 700,
            padding: '2px 6px',
            borderRadius: '4px',
            color: badge.color,
            background: badge.bg,
            whiteSpace: 'nowrap',
            marginTop: '1px',
          }}
        >
          {badge.icon} {badge.label}
        </span>
        <div>
          <p style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', margin: 0 }}>
            {productName} · {facilityName}
          </p>
          <p style={{ fontSize: '11px', color: '#94a3b8', margin: '2px 0 0' }}>
            {alert.referenceNumber} · {alert.participant.name}
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
        <span style={{ fontSize: '11px', color: '#94a3b8' }}>{timeAgo(alert.createdAt)}</span>
        <form action={() => startTransition(() => resolveStockoutAlert(alert.id))}>
          <button
            type="submit"
            disabled={pending}
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              background: pending ? '#f8fafc' : '#fff',
              color: pending ? '#94a3b8' : '#475569',
              cursor: pending ? 'not-allowed' : 'pointer',
            }}
          >
            {pending ? 'Resolving…' : 'Resolve'}
          </button>
        </form>
      </div>
    </div>
  )
}

export function StockoutAlertsPanel({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        padding: '20px 24px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>
          Stockout Alerts
        </h2>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '99px',
            background: '#fef2f2',
            color: '#dc2626',
          }}
        >
          {alerts.length} open
        </span>
      </div>
      <div>
        {alerts.map((alert) => (
          <AlertRow key={alert.id} alert={alert} />
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Add the panel to dashboard/page.tsx**

In `apps/web/app/(dashboard)/dashboard/page.tsx`, add the import at the top (after existing imports):

```typescript
import { StockoutAlertsPanel } from './StockoutAlertsPanel'
```

Add the stockout query to the existing `Promise.all` array (as a new final entry):

```typescript
    prisma.stockoutAlert.findMany({
      where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
      include: {
        participant: { select: { name: true } },
        product: { select: { name: true } },
        facility: { select: { name: true } },
      },
      orderBy: [
        { urgency: 'asc' },   // CRITICAL < URGENT < NORMAL alphabetically — handled in sort below
        { createdAt: 'asc' },
      ],
    }),
```

Add the destructured variable at the end of the `Promise.all` result:

```typescript
    openStockoutAlerts,
```

Add urgency sort after the `Promise.all` (CRITICAL first):

```typescript
  const URGENCY_ORDER: Record<string, number> = { CRITICAL: 0, URGENT: 1, NORMAL: 2 }
  const sortedStockoutAlerts = [...openStockoutAlerts].sort(
    (a, b) => (URGENCY_ORDER[a.urgency] ?? 2) - (URGENCY_ORDER[b.urgency] ?? 2)
  )
```

In the JSX, add the panel **above** the recent orders section. Find the `{/* Recent orders */}` comment (or similar heading) and insert before it:

```tsx
        <StockoutAlertsPanel alerts={sortedStockoutAlerts} />
```

- [ ] **Step 4: Verify dashboard renders**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm build 2>&1 | grep -E "error TS|Error:" | grep -v ETIMEDOUT | head -10
```

Expected: no TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/(dashboard)/dashboard/StockoutAlertsPanel.tsx \
        apps/web/app/(dashboard)/dashboard/actions.ts \
        apps/web/app/(dashboard)/dashboard/page.tsx
git commit -m "feat: add stockout alerts panel to dashboard with one-click resolve"
```

---

## Task 6: Programme settings — managerPhone field

**Files:**
- Modify: `apps/web/app/(dashboard)/programmes/[id]/page.tsx`

- [ ] **Step 1: Add managerPhone display row**

In `apps/web/app/(dashboard)/programmes/[id]/page.tsx`, find the array passed to `.map()` that renders the settings rows (starts with `{ label: 'Programme Name', value: programme.name }`).

Add the following entry **at the end of the array**, before the closing `]`:

```typescript
          {
            label: 'Manager Phone',
            value: programme.managerPhone ?? '—',
          },
```

- [ ] **Step 2: Verify no TypeScript errors**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm build 2>&1 | grep -E "error TS" | head -10
```

Expected: no errors (`programme.managerPhone` is now on the Prisma type after Task 1 migration).

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/(dashboard)/programmes/\[id\]/page.tsx
git commit -m "feat: show managerPhone on programme settings page"
```

---

## Task 7: Full test run + configure Twilio webhook URL

- [ ] **Step 1: Run all tests**

```bash
cd /Users/duanewebber1/Documents/Other\ Projects/NHSCP/apps/web
pnpm test
```

Expected: all tests pass (whatsapp-parser, stockout, whatsapp, allocation, tokens)

- [ ] **Step 2: Set TWILIO_WEBHOOK_URL in .env.local**

Add to `apps/web/.env.local`:

```
TWILIO_WEBHOOK_URL=https://nhscp.co.za/api/v1/whatsapp/inbound
```

For local testing with ngrok:
```
TWILIO_WEBHOOK_URL=https://<your-ngrok-id>.ngrok.io/api/v1/whatsapp/inbound
```

- [ ] **Step 3: Configure Twilio**

In the Twilio Console:
1. Go to Messaging → Senders → WhatsApp Senders
2. Select your WhatsApp sender
3. Set **A message comes in** → Webhook → `https://nhscp.co.za/api/v1/whatsapp/inbound` → HTTP POST

- [ ] **Step 4: Set managerPhone on the NHSCP programme**

Run directly via Prisma Studio or SQL:

```sql
UPDATE "public"."Programme"
SET "managerPhone" = '+27XXXXXXXXX'
WHERE "contractRef" = 'RT75-2025';
```

Replace `+27XXXXXXXXX` with the programme manager's actual number.

- [ ] **Step 5: End-to-end smoke test**

Send from a registered participant's WhatsApp number:
```
STOCKOUT male condoms Khayelitsha CHC CRITICAL
```

Expected:
1. Participant receives: `✅ Stockout logged. Ref: SO-20260517-0001 ...`
2. Manager receives: `🚨 CRITICAL stockout reported ...`
3. Dashboard shows the alert in the Stockout Alerts panel

- [ ] **Step 6: Final commit**

```bash
git add apps/web/.env.local.example  # if you maintain an example file
git commit -m "chore: document TWILIO_WEBHOOK_URL env var"
```
