# Sprint 5: Complete Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the full supply chain loop with Twilio WhatsApp notifications, a delivery detail page, bulk CSV participant import, demand window analytics, a revamped Control Tower, an auto-allocation engine, and programme multi-tenancy context resolution.

**Architecture:** All new features are server components + server actions following existing patterns (no new API routes, no new state management). The WhatsApp utility (`lib/whatsapp.ts`) wraps Twilio and falls back silently if env vars are absent. The allocation engine (`lib/allocation.ts`) is a pure function that can be tested without a database. Programme context is resolved via `lib/programme.ts` which reads `UserProgrammeAccess`.

**Tech Stack:** Next.js 14 App Router · Prisma 5 · Supabase PostgreSQL · Twilio WhatsApp Business API · Vitest · pnpm

---

## File Map

**New files:**
- `apps/web/lib/whatsapp.ts` — Twilio WhatsApp send utility
- `apps/web/lib/allocation.ts` — Pure allocation calculator
- `apps/web/lib/programme.ts` — `getProgrammeContext()` server utility
- `apps/web/lib/__tests__/whatsapp.test.ts` — Tests for normalisation logic
- `apps/web/lib/__tests__/allocation.test.ts` — Tests for allocation algorithm
- `apps/web/app/(dashboard)/deliveries/[id]/page.tsx` — Delivery detail page
- `apps/web/app/(dashboard)/participants/import/page.tsx` — CSV import page (client component)
- `apps/web/app/(dashboard)/participants/import/actions.ts` — CSV upsert server action
- `apps/web/app/(dashboard)/programmes/[id]/page.tsx` — Programme settings page
- `packages/database/prisma/migrations/20260507000000_sprint5/migration.sql` — Adds `quantityAllocated` to `OrderLine` (already present — migration is a no-op verify step)

**Modified files:**
- `apps/web/lib/tokens.ts` — Update `podTokenExpiresAt()` to 30 days
- `apps/web/app/(dashboard)/deliveries/actions.ts` — Add POD token creation + WhatsApp send on dispatch
- `apps/web/app/(dashboard)/demand-windows/[id]/page.tsx` — Add absorption bar, province table, close guard
- `apps/web/app/(dashboard)/demand-windows/actions.ts` — Add WhatsApp send on window open; add allocation write
- `apps/web/app/(dashboard)/demand-windows/new/page.tsx` — Add allocation preview modal
- `apps/web/app/(dashboard)/dashboard/page.tsx` — Add demand window KPI section
- `apps/web/app/pod/[token]/actions.ts` — Add WhatsApp confirmation send
- `apps/web/components/DashboardNav.tsx` — Add Import link under Participants

---

## Task 1: Twilio WhatsApp utility + POD token 30-day expiry

**Files:**
- Create: `apps/web/lib/whatsapp.ts`
- Create: `apps/web/lib/__tests__/whatsapp.test.ts`
- Modify: `apps/web/lib/tokens.ts`

### Step 1: Write the failing tests

```typescript
// apps/web/lib/__tests__/whatsapp.test.ts
// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { normaliseSaPhone } from '../whatsapp'

describe('normaliseSaPhone', () => {
  it('leaves E.164 numbers unchanged', () => {
    expect(normaliseSaPhone('+27821234567')).toBe('+27821234567')
  })

  it('converts 0821234567 to +27821234567', () => {
    expect(normaliseSaPhone('0821234567')).toBe('+27821234567')
  })

  it('strips spaces and dashes', () => {
    expect(normaliseSaPhone('082 123 4567')).toBe('+27821234567')
  })

  it('returns null for empty string', () => {
    expect(normaliseSaPhone('')).toBeNull()
  })

  it('returns null for null input', () => {
    expect(normaliseSaPhone(null)).toBeNull()
  })
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
cd apps/web && pnpm exec vitest run lib/__tests__/whatsapp.test.ts
```

Expected: FAIL — `normaliseSaPhone` not found

- [ ] **Step 3: Implement `lib/whatsapp.ts`**

```typescript
// apps/web/lib/whatsapp.ts
/**
 * WhatsApp notification utility via Twilio.
 * Falls back silently (console.warn) when env vars are not configured.
 * Never throws — callers don't need try/catch.
 */

/**
 * Normalise a South African phone number to E.164 (+27...).
 * Returns null if input is empty or null.
 */
export function normaliseSaPhone(phone: string | null | undefined): string | null {
  if (!phone) return null
  const digits = phone.replace(/[\s\-()]/g, '')
  if (digits.startsWith('+27')) return digits
  if (digits.startsWith('0') && digits.length === 10) return '+27' + digits.slice(1)
  return digits.startsWith('+') ? digits : null
}

/**
 * Send a WhatsApp message via Twilio.
 * Silently skips if TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_FROM are absent.
 */
export async function sendWhatsApp(to: string | null | undefined, body: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID
  const token = process.env.TWILIO_AUTH_TOKEN
  const from = process.env.TWILIO_WHATSAPP_FROM

  const normalisedTo = normaliseSaPhone(to)

  if (!sid || !token || !from) {
    console.warn('[whatsapp] Twilio env vars not configured — skipping send')
    return
  }
  if (!normalisedTo) {
    console.warn('[whatsapp] No valid phone number — skipping send')
    return
  }

  try {
    const credentials = Buffer.from(`${sid}:${token}`).toString('base64')
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          From: from,
          To: `whatsapp:${normalisedTo}`,
          Body: body,
        }).toString(),
      }
    )
    if (!res.ok) {
      const text = await res.text()
      console.error('[whatsapp] Twilio error:', res.status, text)
    }
  } catch (err) {
    console.error('[whatsapp] send failed:', err)
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/web && pnpm exec vitest run lib/__tests__/whatsapp.test.ts
```

Expected: 5 passing

- [ ] **Step 5: Update `podTokenExpiresAt` to 30 days**

In `apps/web/lib/tokens.ts`, change the `podTokenExpiresAt` function:

```typescript
/**
 * Returns the expiry Date for a POD token.
 * POD tokens valid for 30 days from dispatch.
 */
export function podTokenExpiresAt(): Date {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
}
```

- [ ] **Step 6: Update the token test to match 30 days**

In `apps/web/lib/__tests__/tokens.test.ts`, update the `podTokenExpiresAt` describe block:

```typescript
describe('podTokenExpiresAt', () => {
  it('returns a Date approximately 30 days in the future', () => {
    const before = Date.now()
    const expiry = podTokenExpiresAt()
    const after = Date.now()
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000
    expect(expiry.getTime()).toBeGreaterThanOrEqual(before + thirtyDaysMs)
    expect(expiry.getTime()).toBeLessThanOrEqual(after + thirtyDaysMs)
  })
})
```

- [ ] **Step 7: Run all token tests**

```bash
cd apps/web && pnpm exec vitest run lib/__tests__/tokens.test.ts
```

Expected: all passing

- [ ] **Step 8: Commit**

```bash
cd apps/web && git add lib/whatsapp.ts lib/__tests__/whatsapp.test.ts lib/tokens.ts lib/__tests__/tokens.test.ts
git commit -m "feat: add Twilio WhatsApp utility, update POD token to 30 days"
```

---

## Task 2: Auto-allocation engine

**Files:**
- Create: `apps/web/lib/allocation.ts`
- Create: `apps/web/lib/__tests__/allocation.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// apps/web/lib/__tests__/allocation.test.ts
// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { calculateAllocation, AllocationResult } from '../allocation'

describe('calculateAllocation', () => {
  it('distributes evenly when divisible', () => {
    const result = calculateAllocation(300, ['A', 'B', 'C'])
    expect(result).toEqual([
      { participantId: 'A', allocated: 100 },
      { participantId: 'B', allocated: 100 },
      { participantId: 'C', allocated: 100 },
    ])
  })

  it('distributes remainder one unit at a time, starting from first participant', () => {
    // 10 units / 3 participants = 3 each, remainder 1 → first gets 4
    const result = calculateAllocation(10, ['A', 'B', 'C'])
    expect(result).toEqual([
      { participantId: 'A', allocated: 4 },
      { participantId: 'B', allocated: 3 },
      { participantId: 'C', allocated: 3 },
    ])
  })

  it('handles zero stock by giving everyone 0', () => {
    const result = calculateAllocation(0, ['A', 'B'])
    expect(result).toEqual([
      { participantId: 'A', allocated: 0 },
      { participantId: 'B', allocated: 0 },
    ])
  })

  it('handles single participant getting all stock', () => {
    const result = calculateAllocation(500, ['solo'])
    expect(result).toEqual([{ participantId: 'solo', allocated: 500 }])
  })

  it('throws when participant list is empty', () => {
    expect(() => calculateAllocation(100, [])).toThrow('No participants')
  })

  it('total allocated always equals totalStock', () => {
    for (const total of [1, 7, 100, 10001]) {
      const participants = ['A', 'B', 'C', 'D', 'E']
      const result = calculateAllocation(total, participants)
      const sum = result.reduce((s, r) => s + r.allocated, 0)
      expect(sum).toBe(total)
    }
  })
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
cd apps/web && pnpm exec vitest run lib/__tests__/allocation.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement `lib/allocation.ts`**

```typescript
// apps/web/lib/allocation.ts
/**
 * Auto-allocation engine.
 * Proportional equitable distribution per PFMA requirements.
 * Each participant receives within 1 unit of every other participant.
 */

export interface AllocationResult {
  participantId: string
  allocated: number
}

/**
 * Calculate equitable stock allocation across participants.
 *
 * Algorithm:
 * 1. base = floor(totalStock / participantCount)
 * 2. remainder = totalStock mod participantCount
 * 3. First `remainder` participants get base + 1; the rest get base
 *
 * @param totalStock  Total units available to distribute
 * @param participantIds  Array of participant IDs (order determines remainder distribution)
 * @returns Array of AllocationResult, one per participant, in same order as input
 */
export function calculateAllocation(
  totalStock: number,
  participantIds: string[]
): AllocationResult[] {
  if (participantIds.length === 0) throw new Error('No participants provided')

  const base = Math.floor(totalStock / participantIds.length)
  const remainder = totalStock % participantIds.length

  return participantIds.map((participantId, idx) => ({
    participantId,
    allocated: idx < remainder ? base + 1 : base,
  }))
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/web && pnpm exec vitest run lib/__tests__/allocation.test.ts
```

Expected: 6 passing

- [ ] **Step 5: Commit**

```bash
git add apps/web/lib/allocation.ts apps/web/lib/__tests__/allocation.test.ts
git commit -m "feat: add equitable auto-allocation engine with tests"
```

---

## Task 3: Programme context utility

**Files:**
- Create: `apps/web/lib/programme.ts`

This is a server-only utility — no test file needed (it wraps Prisma + Supabase auth, both of which are mocked at the integration level). We verify it works by using it in a real page in Task 8.

- [ ] **Step 1: Create `lib/programme.ts`**

```typescript
// apps/web/lib/programme.ts
/**
 * Programme context resolution.
 * Reads the active programme for the current authenticated user from UserProgrammeAccess.
 * Import only in Server Components and Server Actions.
 */
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export interface ProgrammeContext {
  programmeId: string
  programmeName: string
  programmeShortName: string | null
}

/**
 * Resolves the active programme for the current authenticated user.
 * Throws a redirect to /login if not authenticated.
 * Throws a redirect to /programmes/select if user has no programme access.
 *
 * Usage (Server Component):
 *   const ctx = await getProgrammeContext()
 *   const orders = await prisma.order.findMany({ where: { programmeId: ctx.programmeId } })
 */
export async function getProgrammeContext(): Promise<ProgrammeContext> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const access = await prisma.userProgrammeAccess.findFirst({
    where: { userId: user.id },
    include: { programme: { select: { id: true, name: true, shortName: true } } },
    orderBy: { createdAt: 'asc' },
  })

  if (!access) redirect('/programmes/select')

  return {
    programmeId: access.programme.id,
    programmeName: access.programme.name,
    programmeShortName: access.programme.shortName,
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/lib/programme.ts
git commit -m "feat: add getProgrammeContext() server utility"
```

---

## Task 4: Dispatch creates POD token + sends WhatsApp

**Files:**
- Modify: `apps/web/app/(dashboard)/deliveries/actions.ts`

The existing `confirmDelivery` action confirms a delivery from the dashboard. We need to add a new `dispatchWithPod` action (or modify the existing dispatch path in orders). Looking at the existing code: `orders/actions.ts` has `dispatchOrder`. We modify that.

- [ ] **Step 1: Read the existing dispatch action**

```bash
cat apps/web/app/\(dashboard\)/orders/actions.ts | grep -A 40 "export async function dispatchOrder"
```

- [ ] **Step 2: Open `apps/web/app/(dashboard)/orders/actions.ts` and find `dispatchOrder`**

The existing `dispatchOrder` creates a `Delivery` and `DeliveryLine` inside a `$transaction`. After the transaction, add POD token creation and WhatsApp send.

Replace the `dispatchOrder` function body so the transaction also creates the POD magic token, and after the transaction fires `sendWhatsApp`. The full replacement:

```typescript
export async function dispatchOrder(formData: FormData) {
  await requireAdmin()

  const orderId = formData.get('orderId') as string
  const warehouseId = formData.get('warehouseId') as string
  const driverName = (formData.get('driverName') as string) || null
  const driverPhone = (formData.get('driverPhone') as string) || null
  const vehicleReg = (formData.get('vehicleReg') as string) || null

  if (!orderId || !warehouseId) throw new Error('Order ID and warehouse are required')

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      lines: { include: { product: true } },
      facility: true,
      participant: true,
    },
  })
  if (!order) throw new Error('Order not found')
  if (order.status !== 'APPROVED') throw new Error('Order must be APPROVED before dispatch')

  const podTokenValue = generateToken()

  const delivery = await prisma.$transaction(async (tx) => {
    const del = await tx.delivery.create({
      data: {
        orderId,
        warehouseId,
        facilityId: order.facilityId!,
        programmeId: order.programmeId,
        status: 'DISPATCHED',
        driverName,
        driverPhone,
        vehicleReg,
        dispatchedAt: new Date(),
        lines: {
          create: order.lines.map((line) => ({
            productId: line.productId,
            quantityDispatched: line.quantityApproved ?? line.quantityRequested,
          })),
        },
      },
    })

    // Create POD magic token linked to this delivery
    await tx.magicToken.create({
      data: {
        token: podTokenValue,
        type: 'POD',
        participantId: order.participantId,
        deliveryId: del.id,
        expiresAt: podTokenExpiresAt(),
      },
    })

    // Mark order as DISPATCHED
    await tx.order.update({
      where: { id: orderId },
      data: { status: 'DISPATCHED' },
    })

    return del
  })

  // Send WhatsApp to participant (non-blocking — delivery already committed)
  if (order.participant?.contactPhone) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    const podUrl = `${baseUrl}/pod/${podTokenValue}`
    await sendWhatsApp(
      order.participant.contactPhone,
      `[NHSCP] Your order ${order.orderRef} has been dispatched. Please confirm receipt here: ${podUrl} — this link expires in 30 days.`
    )
  }

  revalidatePath('/orders')
  revalidatePath('/deliveries')
  revalidatePath('/dashboard')
  redirect(`/deliveries/${delivery.id}`)
}
```

Add the missing imports at the top of `orders/actions.ts`:

```typescript
import { generateToken, podTokenExpiresAt } from '@/lib/tokens'
import { sendWhatsApp } from '@/lib/whatsapp'
```

- [ ] **Step 3: Verify build compiles**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -20
```

Expected: no errors (or only pre-existing unrelated errors)

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/\(dashboard\)/orders/actions.ts
git commit -m "feat: dispatch creates POD token and sends WhatsApp notification"
```

---

## Task 5: Delivery detail page `/deliveries/[id]`

**Files:**
- Create: `apps/web/app/(dashboard)/deliveries/[id]/page.tsx`

Note: `apps/web/app/(dashboard)/deliveries/[id]/confirm/page.tsx` already exists — this new `page.tsx` is the parent route, one level up.

- [ ] **Step 1: Create the delivery detail page**

```typescript
// apps/web/app/(dashboard)/deliveries/[id]/page.tsx
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'

export default async function DeliveryDetailPage({ params }: { params: { id: string } }) {
  const delivery = await prisma.delivery.findUnique({
    where: { id: params.id },
    include: {
      order: {
        include: {
          participant: true,
          lines: { include: { product: true } },
        },
      },
      lines: { include: { product: true } },
      magicTokens: { where: { type: 'POD' }, take: 1 },
    },
  })

  if (!delivery) notFound()

  const isPodSigned = delivery.status === 'DELIVERED'
  const totalDispatched = delivery.lines.reduce((s, l) => s + l.quantityDispatched, 0)

  // Timeline steps
  const steps = [
    {
      label: 'Order Placed',
      date: delivery.order?.createdAt ?? null,
      done: true,
    },
    {
      label: 'Approved',
      date: delivery.order?.approvedAt ?? null,
      done: !!delivery.order?.approvedAt,
    },
    {
      label: 'Dispatched',
      date: delivery.dispatchedAt ?? null,
      done: !!delivery.dispatchedAt,
    },
    {
      label: 'POD Signed',
      date: delivery.podSignedAt ?? null,
      done: isPodSigned,
    },
  ]

  return (
    <div className="max-w-2xl space-y-5">
      {/* Breadcrumb */}
      <Link href="/deliveries" className="text-xs" style={{ color: '#64748b' }}>← Deliveries</Link>

      {/* Header band */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#94a3b8' }}>
              {delivery.order?.orderRef ?? delivery.deliveryRef.slice(0, 16)}
            </p>
            <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>
              {delivery.order?.participant?.name ?? 'Direct Delivery'}
            </h1>
            <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
              {delivery.order?.participant?.province ?? '—'} · {totalDispatched.toLocaleString()} units dispatched
            </p>
          </div>
          <div className="text-right">
            {delivery.dispatchedAt && (
              <p className="text-xs" style={{ color: '#64748b' }}>
                Dispatched {delivery.dispatchedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            )}
          </div>
        </div>

        {/* Product lines */}
        <div className="mt-4 space-y-1">
          {delivery.lines.map((line) => (
            <div key={line.id} className="flex items-center justify-between">
              <span className="text-xs" style={{ color: '#475569' }}>{line.product.name}</span>
              <span className="text-xs font-mono font-semibold" style={{ color: '#0f172a' }}>{line.quantityDispatched.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>

      {/* POD status panel */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: '#94a3b8' }}>Proof of Delivery</p>
        {isPodSigned ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ background: '#22c55e' }} />
              <span className="text-xs font-semibold" style={{ color: '#15803d' }}>POD Received</span>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-2 text-xs">
              <div>
                <p className="font-medium uppercase tracking-wide text-[10px]" style={{ color: '#94a3b8' }}>Signee</p>
                <p style={{ color: '#0f172a' }}>{delivery.podSigneeName ?? '—'}</p>
              </div>
              <div>
                <p className="font-medium uppercase tracking-wide text-[10px]" style={{ color: '#94a3b8' }}>Signed At</p>
                <p style={{ color: '#0f172a' }}>
                  {delivery.podSignedAt?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) ?? '—'}
                </p>
              </div>
              {delivery.podNotes && (
                <div className="col-span-2">
                  <p className="font-medium uppercase tracking-wide text-[10px]" style={{ color: '#94a3b8' }}>Notes</p>
                  <p style={{ color: '#64748b' }}>{delivery.podNotes}</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ background: '#94a3b8' }} />
            <span className="text-xs" style={{ color: '#64748b' }}>Awaiting proof of delivery</span>
          </div>
        )}
      </div>

      {/* Timeline strip */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: '#94a3b8' }}>Timeline</p>
        <div className="flex items-start gap-0">
          {steps.map((step, idx) => (
            <div key={step.label} className="flex-1">
              <div className="flex items-center">
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0 z-10"
                  style={{ background: step.done ? '#1e6e25' : '#e2e8f0', border: '2px solid white', boxShadow: '0 0 0 1px ' + (step.done ? '#1e6e25' : '#e2e8f0') }}
                />
                {idx < steps.length - 1 && (
                  <div className="flex-1 h-0.5" style={{ background: steps[idx + 1].done ? '#1e6e25' : '#e2e8f0' }} />
                )}
              </div>
              <div className="mt-2 pr-2">
                <p className="text-[10px] font-semibold" style={{ color: step.done ? '#0f172a' : '#94a3b8' }}>{step.label}</p>
                {step.date && (
                  <p className="text-[10px] mt-0.5" style={{ color: '#94a3b8' }}>
                    {step.date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Update the deliveries list to link to detail page**

In `apps/web/app/(dashboard)/deliveries/page.tsx`, find the table row with `canConfirm` logic. Add a "View" link for all rows alongside the confirm button. Wrap the delivery ref in a Link:

```tsx
<td className="px-5 py-2 font-mono text-xs text-gray-600">
  <Link href={`/deliveries/${delivery.id}`} className="hover:text-blue-600">
    {delivery.deliveryRef.slice(0, 12)}…
  </Link>
</td>
```

- [ ] **Step 3: Verify the page builds**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/\(dashboard\)/deliveries/
git commit -m "feat: add delivery detail page with POD status and timeline"
```

---

## Task 6: POD submit sends WhatsApp confirmation

**Files:**
- Modify: `apps/web/app/pod/[token]/actions.ts`

- [ ] **Step 1: Add WhatsApp send after POD transaction**

Add the import at the top of `apps/web/app/pod/[token]/actions.ts`:

```typescript
import { sendWhatsApp } from '@/lib/whatsapp'
```

After the `prisma.$transaction(...)` block and before `revalidatePath`, add:

```typescript
  // Send WhatsApp confirmation to participant
  const participantPhone = magicToken.participant?.contactPhone ?? null
  if (participantPhone) {
    await sendWhatsApp(
      participantPhone,
      `[NHSCP] Thank you ${magicToken.participant?.name ?? ''}. Your proof of delivery has been recorded. Receipt confirmed.`
    )
  }
```

To get the participant phone, update the `findUnique` include at the top of `submitPod`:

```typescript
  const magicToken = await prisma.magicToken.findUnique({
    where: { token },
    include: {
      participant: { select: { name: true, contactPhone: true } },
      delivery: { include: { lines: true } },
    },
  })
```

- [ ] **Step 2: Verify build**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/pod/
git commit -m "feat: POD submit sends WhatsApp confirmation to participant"
```

---

## Task 7: Demand window opens — send WhatsApp to all participants

**Files:**
- Modify: `apps/web/app/(dashboard)/demand-windows/actions.ts`

The existing `createDemandWindow` action already calls `notifyParticipantWindowOpen` which has a WhatsApp stub. Replace the stub with real `sendWhatsApp` calls.

- [ ] **Step 1: Add WhatsApp import to demand-windows/actions.ts**

At the top of `apps/web/app/(dashboard)/demand-windows/actions.ts`, add:

```typescript
import { sendWhatsApp } from '@/lib/whatsapp'
```

- [ ] **Step 2: Replace the notification loop**

In `createDemandWindow`, after the `$transaction`, replace the existing `notifyParticipantWindowOpen` loop with a combined email + WhatsApp send:

```typescript
  // Send notifications (fire-and-forget after transaction)
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const tokens = await prisma.magicToken.findMany({
    where: { demandWindowId: demandWindow.id },
    include: { participant: true },
  })

  try {
    await Promise.all(
      tokens.map(async (t) => {
        if (!t.participant) return
        const payload = buildOrderNotificationPayload({
          participantName: t.participant.name,
          productName: declaration.product.name,
          quantityAvailable: totalAvailable,
          closesAt,
          token: t.token,
          baseUrl,
        })

        // Email via Resend
        await notifyParticipantWindowOpen({ participant: t.participant, payload })

        // WhatsApp via Twilio
        await sendWhatsApp(t.participant.contactPhone, payload.whatsappBody)
      })
    )
  } catch (err) {
    console.error('[createDemandWindow] notification dispatch failed:', err)
  }
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/\(dashboard\)/demand-windows/actions.ts
git commit -m "feat: demand window open triggers WhatsApp notifications to participants"
```

---

## Task 8: Demand window — allocation modal + write to OrderLine

**Files:**
- Modify: `apps/web/app/(dashboard)/demand-windows/new/page.tsx`
- Modify: `apps/web/app/(dashboard)/demand-windows/actions.ts`

The allocation modal is a client-side preview inside a form. When the user confirms, a hidden input carries the allocation JSON to the server action.

- [ ] **Step 1: Read the existing new/page.tsx**

```bash
cat apps/web/app/\(dashboard\)/demand-windows/new/page.tsx
```

- [ ] **Step 2: Add allocation preview to the create form**

In `demand-windows/new/page.tsx`, the page currently shows a form to create a demand window. After the `totalAvailable` field, add a hidden allocation section. This requires converting the page to a client component to support the modal.

Replace the entire file content:

```tsx
// apps/web/app/(dashboard)/demand-windows/new/page.tsx
'use client'

import { useState } from 'react'
import { createDemandWindow } from '../actions'
import { calculateAllocation } from '@/lib/allocation'

// Participant shape we get from the server (passed as props via a wrapper)
// We actually fetch participants in a server component wrapper and pass them down.
// See DemandWindowNewPageWrapper below.
interface ParticipantOption {
  id: string
  name: string
  province: string
  type: string
}

interface DemandWindowNewPageProps {
  participants: ParticipantOption[]
  declarations: { id: string; productName: string; supplierName: string; availableQty: number }[]
  programmes: { id: string; name: string }[]
}

export default function DemandWindowNewPage({
  participants,
  declarations,
  programmes,
}: DemandWindowNewPageProps) {
  const [totalAvailable, setTotalAvailable] = useState(0)
  const [notifyLevel, setNotifyLevel] = useState<'PROVINCE' | 'DISTRICT' | 'BOTH'>('PROVINCE')
  const [showAllocation, setShowAllocation] = useState(false)

  const filteredParticipants = participants.filter(
    (p) => notifyLevel === 'BOTH' || p.type === notifyLevel
  )

  const allocation = totalAvailable > 0 && filteredParticipants.length > 0
    ? calculateAllocation(totalAvailable, filteredParticipants.map((p) => p.id))
    : []

  const allocationMap = Object.fromEntries(allocation.map((a) => [a.participantId, a.allocated]))

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>New Demand Window</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Open a window for participants to place orders</p>
      </div>

      <form action={createDemandWindow} className="bg-white rounded-xl p-5 space-y-4" style={{ border: '1px solid #e2e8f0' }}>

        {/* Programme */}
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>Programme</span>
          <select name="programmeId" required className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>

        {/* Stock declaration */}
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>Stock Declaration</span>
          <select name="declarationId" required className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
            {declarations.map((d) => (
              <option key={d.id} value={d.id}>{d.productName} — {d.supplierName} ({d.availableQty.toLocaleString()} units)</option>
            ))}
          </select>
        </label>

        {/* Notify level */}
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>Notify Level</span>
          <select
            name="notifyLevel"
            required
            value={notifyLevel}
            onChange={(e) => setNotifyLevel(e.target.value as typeof notifyLevel)}
            className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            <option value="PROVINCE">Provinces only</option>
            <option value="DISTRICT">Districts only</option>
            <option value="BOTH">Both provinces and districts</option>
          </select>
        </label>

        {/* Closing date */}
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>Closing Date & Time</span>
          <input type="datetime-local" name="closesAt" required className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
        </label>

        {/* Total available */}
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>Total Units Available</span>
          <input
            type="number"
            name="totalAvailable"
            min={0}
            required
            value={totalAvailable || ''}
            onChange={(e) => setTotalAvailable(parseInt(e.target.value || '0', 10))}
            className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </label>

        {/* Notes */}
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>Notes (optional)</span>
          <textarea name="notes" rows={2} className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
        </label>

        {/* Allocation preview button */}
        {totalAvailable > 0 && filteredParticipants.length > 0 && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowAllocation(true)}
              className="text-xs font-semibold underline"
              style={{ color: '#1e6e25' }}
            >
              Preview allocation ({filteredParticipants.length} participants)
            </button>
          </div>
        )}

        {/* Hidden allocation JSON for server */}
        <input type="hidden" name="allocationJson" value={JSON.stringify(allocation)} />

        <button
          type="submit"
          className="w-full py-2 rounded-lg text-sm font-semibold text-white"
          style={{ background: '#1e6e25' }}
        >
          Open Demand Window
        </button>
      </form>

      {/* Allocation modal */}
      {showAllocation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4 max-h-[80vh] overflow-y-auto" style={{ border: '1px solid #e2e8f0' }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold" style={{ color: '#0f172a' }}>Allocation Preview</h2>
              <button onClick={() => setShowAllocation(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <p className="text-xs mb-3" style={{ color: '#64748b' }}>
              {totalAvailable.toLocaleString()} units distributed proportionally across {filteredParticipants.length} participants
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <th className="text-left py-1.5 font-semibold" style={{ color: '#94a3b8' }}>Participant</th>
                  <th className="text-left py-1.5 font-semibold" style={{ color: '#94a3b8' }}>Province</th>
                  <th className="text-right py-1.5 font-semibold" style={{ color: '#94a3b8' }}>Allocated</th>
                </tr>
              </thead>
              <tbody>
                {filteredParticipants.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td className="py-1.5" style={{ color: '#1e293b' }}>{p.name}</td>
                    <td className="py-1.5" style={{ color: '#64748b' }}>{p.province}</td>
                    <td className="py-1.5 text-right font-mono font-semibold" style={{ color: '#0f172a' }}>{(allocationMap[p.id] ?? 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button
              onClick={() => setShowAllocation(false)}
              className="mt-4 w-full py-2 rounded-lg text-sm font-semibold text-white"
              style={{ background: '#1e6e25' }}
            >
              Looks good — close preview
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Create the server component wrapper for new/page.tsx**

The client component above needs data. Create a wrapper server component at the same path by renaming strategy: make the original `new/page.tsx` a server component that fetches data and renders the client component.

Replace the file with a server component that fetches data and renders the client:

```tsx
// The file is ALREADY the default export — it just needs to be a server component wrapper.
// Replace the entire file with:

import { prisma } from '@/lib/prisma'
import DemandWindowNewPage from './DemandWindowNewClient'

export default async function DemandWindowNewPageWrapper() {
  const [participants, declarations, programmes] = await Promise.all([
    prisma.participant.findMany({
      where: { active: true },
      select: { id: true, name: true, province: true, type: true },
      orderBy: [{ type: 'asc' }, { province: 'asc' }, { name: 'asc' }],
    }),
    prisma.supplierStockDeclaration.findMany({
      where: { status: 'CONFIRMED' },
      include: { product: true, supplier: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.programme.findMany({
      where: { status: { in: ['ACTIVE', 'DRAFT'] } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ])

  return (
    <DemandWindowNewPage
      participants={participants}
      declarations={declarations.map((d) => ({
        id: d.id,
        productName: d.product.name,
        supplierName: d.supplier.name,
        availableQty: d.quantityAvailable,
      }))}
      programmes={programmes}
    />
  )
}
```

Save the client component code from Step 2 as `apps/web/app/(dashboard)/demand-windows/new/DemandWindowNewClient.tsx`.

- [ ] **Step 4: Update `createDemandWindow` to write allocation to OrderLines**

In `demand-windows/actions.ts`, after the demand window `$transaction`, add an `allocationJson` parse step that writes `quantityAllocated` to the magic tokens' future order lines. Since orders don't exist yet at window-creation time, we store the per-participant allocation in a new field on the magic tokens or use the demand window notes as a temporary store.

**Simpler approach (YAGNI):** Store allocation amounts on `DemandWindow` as notes JSON, and apply them when orders are submitted. For Sprint 5, store the allocation preview as `allocationJson` in the `DemandWindow.notes` field suffixed with a JSON block. The `OrderLine.quantityAllocated` will be written when the order is approved.

Add this after the `$transaction` in `createDemandWindow`, just before the notifications:

```typescript
  // Store allocation amounts for later use when approving orders
  const allocationJsonRaw = formData.get('allocationJson') as string
  if (allocationJsonRaw) {
    try {
      const parsed = JSON.parse(allocationJsonRaw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        await prisma.demandWindow.update({
          where: { id: demandWindow.id },
          data: {
            notes: [notes, `__ALLOC__${allocationJsonRaw}`].filter(Boolean).join('\n'),
          },
        })
      }
    } catch {
      // Allocation JSON malformed — skip silently
    }
  }
```

- [ ] **Step 5: Verify build**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/app/\(dashboard\)/demand-windows/new/
git commit -m "feat: demand window create shows allocation preview modal"
```

---

## Task 9: Demand window detail — absorption bar + province table + close guard

**Files:**
- Modify: `apps/web/app/(dashboard)/demand-windows/[id]/page.tsx`

- [ ] **Step 1: Add absorption bar and province table**

In `demand-windows/[id]/page.tsx`, after the existing KPI strip (the 4-card grid), add the absorption bar section. Also replace the simple "Close Window" button with a guard modal.

Add these computed values after the existing `isOpen` line:

```typescript
  // Absorption calculations
  const totalAllocated = dw.totalAvailable
  const absorptionPct = totalAllocated > 0 ? Math.round((totalUnitsRequested / totalAllocated) * 100) : 0
  const absorptionColor = absorptionPct >= 80 ? '#22c55e' : absorptionPct >= 50 ? '#f59e0b' : '#ef4444'

  // Province breakdown
  const provinceMap = new Map<string, { allocated: number; ordered: number }>()
  for (const t of dw.magicTokens) {
    const province = t.participant?.province ?? 'Unknown'
    if (!provinceMap.has(province)) provinceMap.set(province, { allocated: 0, ordered: 0 })
    const entry = provinceMap.get(province)!
    // Allocate evenly for display (total / participant count per province)
    entry.allocated += Math.round(dw.totalAvailable / dw.magicTokens.length)
    if (t.used) {
      entry.ordered += t.order?.lines.reduce((s, l) => s + l.quantityRequested, 0) ?? 0
    }
  }

  const pendingCount = dw.magicTokens.filter(t => !t.used).length
```

Add the absorption bar JSX after the KPI strip and before the meta card:

```tsx
      {/* Absorption bar */}
      <div className="bg-white rounded-xl p-4" style={{ border: '1px solid #e2e8f0' }}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold" style={{ color: '#374151' }}>Absorption Rate</p>
          <span className="text-sm font-bold" style={{ color: absorptionColor }}>{absorptionPct}%</span>
        </div>
        <div className="h-2 rounded-full" style={{ background: '#f1f5f9' }}>
          <div
            className="h-2 rounded-full transition-all"
            style={{ width: `${Math.min(absorptionPct, 100)}%`, background: absorptionColor }}
          />
        </div>
        <p className="text-[10px] mt-1.5" style={{ color: '#94a3b8' }}>
          {totalUnitsRequested.toLocaleString()} of {totalAllocated.toLocaleString()} units ordered
        </p>
      </div>

      {/* Province breakdown */}
      {provinceMap.size > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Province Breakdown</p>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
                <th className="text-left px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Province</th>
                <th className="text-right px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Ordered</th>
                <th className="text-right px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Allocation</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(provinceMap.entries()).map(([province, data], i) => (
                <tr key={province} style={{ borderBottom: '1px solid #f8fafc' }}>
                  <td className="px-4 py-2 font-medium" style={{ color: '#1e293b' }}>{province}</td>
                  <td className="px-4 py-2 text-right font-mono" style={{ color: '#0f172a' }}>{data.ordered.toLocaleString()}</td>
                  <td className="px-4 py-2 text-right font-mono" style={{ color: '#94a3b8' }}>{data.allocated.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
```

Replace the simple `<form action={closeDemandWindow}>` button with a guard that shows a confirmation message inline (no separate modal component needed — use a details/summary HTML element):

```tsx
        {isOpen && (
          <details className="relative">
            <summary className="px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer list-none" style={{ background: '#fee2e2', color: '#dc2626' }}>
              Close Window
            </summary>
            <div className="absolute right-0 top-full mt-1 bg-white rounded-xl p-4 z-10 w-72" style={{ border: '1px solid #fecaca', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}>
              <p className="text-xs font-semibold mb-1" style={{ color: '#991b1b' }}>Confirm close?</p>
              <p className="text-xs mb-3" style={{ color: '#64748b' }}>
                {pendingCount > 0
                  ? `${pendingCount} participant${pendingCount > 1 ? 's have' : ' has'} not ordered yet. Closing now will forfeit their allocation.`
                  : 'All participants have responded. Safe to close.'}
              </p>
              <form action={closeDemandWindow}>
                <input type="hidden" name="id" value={dw.id} />
                <button type="submit" className="w-full py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: '#dc2626' }}>
                  Yes, close window
                </button>
              </form>
            </div>
          </details>
        )}
```

- [ ] **Step 2: Verify build**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/\(dashboard\)/demand-windows/
git commit -m "feat: demand window detail adds absorption bar, province breakdown, close guard"
```

---

## Task 10: Control Tower demand window KPIs

**Files:**
- Modify: `apps/web/app/(dashboard)/dashboard/page.tsx`

- [ ] **Step 1: Add demand window queries to the existing Promise.all**

In `dashboard/page.tsx`, add two new queries to the existing `Promise.all` array:

```typescript
    // Add these two to the existing Promise.all:
    prisma.demandWindow.count({ where: { status: 'OPEN' } }),
    prisma.demandWindow.findMany({
      where: { status: 'OPEN' },
      include: {
        magicTokens: {
          select: {
            used: true,
          },
        },
      },
    }),
```

Destructure the new values:

```typescript
  const [
    // ... existing destructures ...,
    openDemandWindowCount,
    openDemandWindows,
  ] = await Promise.all([...])
```

Add computed values:

```typescript
  // Demand window KPIs
  const dwTotalParticipants = openDemandWindows.reduce((s, dw) => s + dw.magicTokens.length, 0)
  const dwTotalOrdered = openDemandWindows.reduce((s, dw) => s + dw.magicTokens.filter(t => t.used).length, 0)
  const dwResponseRate = dwTotalParticipants > 0 ? Math.round((dwTotalOrdered / dwTotalParticipants) * 100) : 0
```

- [ ] **Step 2: Add a Demand Windows section to the dashboard**

After the existing CompactKpi grid, add a new demand windows KPI row before the main 2-column layout. Insert this JSX:

```tsx
      {/* Demand Windows KPI strip */}
      {openDemandWindowCount > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ background: '#22c55e' }} />
              <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>
                {openDemandWindowCount} Open Demand Window{openDemandWindowCount > 1 ? 's' : ''}
              </h2>
            </div>
            <Link href="/demand-windows" className="text-xs font-medium" style={{ color: '#1e6e25' }}>View all →</Link>
          </div>
          <div className="grid grid-cols-3 divide-x" style={{ divideColor: '#f1f5f9' }}>
            <div className="px-5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Participants Notified</p>
              <p className="text-xl font-bold mt-0.5" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{dwTotalParticipants}</p>
            </div>
            <div className="px-5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Response Rate</p>
              <p className="text-xl font-bold mt-0.5" style={{ color: dwResponseRate >= 80 ? '#22c55e' : dwResponseRate >= 50 ? '#f59e0b' : '#ef4444', letterSpacing: '-0.03em' }}>{dwResponseRate}%</p>
            </div>
            <div className="px-5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Have Ordered</p>
              <p className="text-xl font-bold mt-0.5" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{dwTotalOrdered} / {dwTotalParticipants}</p>
            </div>
          </div>
        </div>
      )}
```

- [ ] **Step 3: Verify build**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/\(dashboard\)/dashboard/page.tsx
git commit -m "feat: Control Tower adds open demand window KPI strip"
```

---

## Task 11: Bulk participant CSV import

**Files:**
- Create: `apps/web/app/(dashboard)/participants/import/page.tsx`
- Create: `apps/web/app/(dashboard)/participants/import/actions.ts`
- Create: `docs/seed/participants.csv`
- Modify: `apps/web/components/DashboardNav.tsx`

- [ ] **Step 1: Create the seed CSV**

```csv
name,province,district,contactPhone,email
Western Cape Province,Western Cape,,+27219876543,wc@nhscp.co.za
Eastern Cape Province,Eastern Cape,,+27415551234,ec@nhscp.co.za
Northern Cape Province,Northern Cape,,+27539876543,nc@nhscp.co.za
Free State Province,Free State,,+27515551234,fs@nhscp.co.za
KwaZulu-Natal Province,KwaZulu-Natal,,+27319876543,kzn@nhscp.co.za
Limpopo Province,Limpopo,,+27159876543,lim@nhscp.co.za
Mpumalanga Province,Mpumalanga,,+27139876543,mp@nhscp.co.za
Gauteng Province,Gauteng,,+27119876543,gp@nhscp.co.za
North West Province,North West,,+27189876543,nw@nhscp.co.za
Cape Town Metro,Western Cape,City of Cape Town,+27219876001,ctm@nhscp.co.za
Garden Route District,Western Cape,Garden Route,+27445551234,gr@nhscp.co.za
Cape Winelands District,Western Cape,Cape Winelands,+27218765432,cw@nhscp.co.za
Nelson Mandela Bay Metro,Eastern Cape,Nelson Mandela Bay,+27415552222,nmbm@nhscp.co.za
Buffalo City Metro,Eastern Cape,Buffalo City,+27435553333,bcm@nhscp.co.za
OR Tambo District,Eastern Cape,O.R. Tambo,+27475554444,ort@nhscp.co.za
Amathole District,Eastern Cape,Amathole,+27435555555,am@nhscp.co.za
eThekwini Metro,KwaZulu-Natal,eThekwini,+27319876001,eth@nhscp.co.za
uMgungundlovu District,KwaZulu-Natal,uMgungundlovu,+27339876543,umg@nhscp.co.za
King Cetshwayo District,KwaZulu-Natal,King Cetshwayo,+27359876543,kc@nhscp.co.za
iLembe District,KwaZulu-Natal,iLembe,+27329876543,il@nhscp.co.za
City of Johannesburg,Gauteng,City of Johannesburg,+27119876001,joh@nhscp.co.za
City of Tshwane,Gauteng,City of Tshwane,+27129876001,tsh@nhscp.co.za
Ekurhuleni Metro,Gauteng,Ekurhuleni,+27119876002,eku@nhscp.co.za
Sedibeng District,Gauteng,Sedibeng,+27169876543,sed@nhscp.co.za
West Rand District,Gauteng,West Rand,+27119876003,wr@nhscp.co.za
City of Polokwane,Limpopo,Polokwane,+27159876001,pol@nhscp.co.za
Vhembe District,Limpopo,Vhembe,+27159876002,vhe@nhscp.co.za
Capricorn District,Limpopo,Capricorn,+27159876003,cap@nhscp.co.za
Mopani District,Limpopo,Mopani,+27359876001,mop@nhscp.co.za
Nkangala District,Mpumalanga,Nkangala,+27139876001,nka@nhscp.co.za
Ehlanzeni District,Mpumalanga,Ehlanzeni,+27139876002,ehl@nhscp.co.za
Gert Sibande District,Mpumalanga,Gert Sibande,+27179876543,gs@nhscp.co.za
```

Save to `docs/seed/participants.csv`.

- [ ] **Step 2: Create the server action**

```typescript
// apps/web/app/(dashboard)/participants/import/actions.ts
'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth/requireAdmin'

export interface ImportRow {
  name: string
  province: string
  district: string
  contactPhone: string
  email: string
}

export interface ImportResult {
  created: number
  updated: number
  skipped: number
  errors: string[]
}

export async function importParticipants(rows: ImportRow[]): Promise<ImportResult> {
  await requireAdmin()

  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] }

  for (const row of rows) {
    const name = row.name.trim()
    if (!name) {
      result.errors.push(`Row skipped: empty name`)
      result.skipped++
      continue
    }
    if (!row.province.trim()) {
      result.errors.push(`${name}: missing province`)
      result.skipped++
      continue
    }

    // Determine type from district column
    const type: 'PROVINCE' | 'DISTRICT' = row.district?.trim() ? 'DISTRICT' : 'PROVINCE'

    try {
      const existing = await prisma.participant.findFirst({
        where: { name: { equals: name, mode: 'insensitive' } },
      })

      if (existing) {
        await prisma.participant.update({
          where: { id: existing.id },
          data: {
            province: row.province.trim(),
            contactPhone: row.contactPhone.trim() || null,
            contactEmail: row.email.trim() || null,
          },
        })
        result.updated++
      } else {
        await prisma.participant.create({
          data: {
            name,
            type,
            province: row.province.trim(),
            contactName: name, // default contactName to participant name
            contactPhone: row.contactPhone.trim() || null,
            contactEmail: row.email.trim() || null,
          },
        })
        result.created++
      }
    } catch (err) {
      result.errors.push(`${name}: ${err instanceof Error ? err.message : 'unknown error'}`)
      result.skipped++
    }
  }

  revalidatePath('/participants')
  return result
}
```

- [ ] **Step 3: Create the import page (client component)**

```tsx
// apps/web/app/(dashboard)/participants/import/page.tsx
'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { importParticipants, ImportRow, ImportResult } from './actions'

function parseCsv(text: string): ImportRow[] {
  const lines = text.trim().split('\n')
  if (lines.length < 2) return []
  // Skip header
  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
    return {
      name: cols[0] ?? '',
      province: cols[1] ?? '',
      district: cols[2] ?? '',
      contactPhone: cols[3] ?? '',
      email: cols[4] ?? '',
    }
  }).filter((r) => r.name)
}

export default function ParticipantImportPage() {
  const [rows, setRows] = useState<ImportRow[]>([])
  const [result, setResult] = useState<ImportResult | null>(null)
  const [loading, setLoading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      setRows(parseCsv(text))
      setResult(null)
    }
    reader.readAsText(file)
  }

  async function handleImport() {
    setLoading(true)
    const r = await importParticipants(rows)
    setResult(r)
    setLoading(false)
    setRows([])
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <Link href="/participants" className="text-xs" style={{ color: '#64748b' }}>← Participants</Link>
        <h1 className="text-xl font-bold mt-1" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Import Participants</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Upload a CSV to bulk-add or update participants. Upserts by name (case-insensitive).</p>
      </div>

      {/* CSV format hint */}
      <div className="bg-gray-50 rounded-xl p-4 text-xs font-mono" style={{ border: '1px solid #e2e8f0', color: '#475569' }}>
        name,province,district,contactPhone,email
      </div>

      {/* File picker */}
      <div className="bg-white rounded-xl p-5 space-y-3" style={{ border: '1px solid #e2e8f0' }}>
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>CSV File</span>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFile}
            className="mt-1 block w-full text-sm text-gray-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
          />
        </label>
      </div>

      {/* Preview */}
      {rows.length > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>
              Preview — {rows.length} row{rows.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #f1f5f9' }}>
                  {['Name', 'Province', 'District', 'Phone', 'Email'].map((h) => (
                    <th key={h} className="text-left px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 20).map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td className="px-4 py-1.5 font-medium" style={{ color: '#1e293b' }}>{row.name || <span style={{ color: '#ef4444' }}>⚠ empty</span>}</td>
                    <td className="px-4 py-1.5" style={{ color: '#475569' }}>{row.province}</td>
                    <td className="px-4 py-1.5" style={{ color: '#475569' }}>{row.district || '—'}</td>
                    <td className="px-4 py-1.5 font-mono" style={{ color: '#475569' }}>{row.contactPhone || '—'}</td>
                    <td className="px-4 py-1.5" style={{ color: '#475569' }}>{row.email || '—'}</td>
                  </tr>
                ))}
                {rows.length > 20 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-2 text-center text-xs" style={{ color: '#94a3b8' }}>
                      … and {rows.length - 20} more rows
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3" style={{ borderTop: '1px solid #f1f5f9' }}>
            <button
              onClick={handleImport}
              disabled={loading}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
              style={{ background: '#1e6e25' }}
            >
              {loading ? 'Importing…' : `Import ${rows.length} participant${rows.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="bg-white rounded-xl p-5 space-y-2" style={{ border: '1px solid #e2e8f0' }}>
          <p className="text-sm font-semibold" style={{ color: '#0f172a' }}>Import complete</p>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { label: 'Created', value: result.created, color: '#22c55e' },
              { label: 'Updated', value: result.updated, color: '#3b82f6' },
              { label: 'Skipped', value: result.skipped, color: '#f59e0b' },
            ].map(({ label, value, color }) => (
              <div key={label} className="rounded-lg p-3" style={{ background: '#f8fafc' }}>
                <p className="text-xl font-bold" style={{ color }}>{value}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide mt-0.5" style={{ color: '#94a3b8' }}>{label}</p>
              </div>
            ))}
          </div>
          {result.errors.length > 0 && (
            <div className="mt-2 text-xs space-y-1">
              {result.errors.map((e, i) => (
                <p key={i} style={{ color: '#ef4444' }}>⚠ {e}</p>
              ))}
            </div>
          )}
          <Link href="/participants" className="text-xs font-medium" style={{ color: '#1e6e25' }}>View participants →</Link>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Add Import link to DashboardNav**

In `apps/web/components/DashboardNav.tsx`, find the section with the "Participants" nav link. Add an "Import" sub-link immediately after it:

```tsx
<Link href="/participants/import" className="...text-xs...">Import CSV</Link>
```

(Match the exact className pattern used by existing sub-links in the nav — look at how "Demand Windows" and "New" links are styled in the existing file.)

- [ ] **Step 5: Create the seed directory and verify CSV**

```bash
mkdir -p docs/seed
# File already created in step 1
wc -l docs/seed/participants.csv
```

Expected: 33 lines (1 header + 32 data rows)

- [ ] **Step 6: Verify build**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 7: Commit**

```bash
git add apps/web/app/\(dashboard\)/participants/import/ apps/web/components/DashboardNav.tsx docs/seed/participants.csv
git commit -m "feat: bulk CSV participant import with preview, upsert, and seed file"
```

---

## Task 12: Programme settings page `/programmes/[id]`

**Files:**
- Create: `apps/web/app/(dashboard)/programmes/[id]/page.tsx`

- [ ] **Step 1: Create the programme settings page**

```tsx
// apps/web/app/(dashboard)/programmes/[id]/page.tsx
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  DRAFT:    { label: 'Draft',    className: 'bg-gray-100 text-gray-600' },
  ACTIVE:   { label: 'Active',   className: 'bg-green-50 text-green-700' },
  CLOSED:   { label: 'Closed',   className: 'bg-red-50 text-red-600' },
  ARCHIVED: { label: 'Archived', className: 'bg-gray-50 text-gray-400' },
}

export default async function ProgrammeSettingsPage({ params }: { params: { id: string } }) {
  const programme = await prisma.programme.findUnique({
    where: { id: params.id },
    include: {
      _count: {
        select: {
          orders: true,
          deliveries: true,
          demandWindows: true,
        },
      },
    },
  })

  if (!programme) notFound()

  const style = STATUS_STYLE[programme.status] ?? { label: programme.status, className: 'bg-gray-100 text-gray-600' }

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Programme Settings</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Read-only programme information</p>
      </div>

      <div className="bg-white rounded-xl p-5 space-y-4" style={{ border: '1px solid #e2e8f0' }}>
        {[
          { label: 'Programme Name', value: programme.name },
          { label: 'Short Name', value: programme.shortName ?? '—' },
          { label: 'Contract Ref', value: programme.contractRef },
          { label: 'Sector', value: programme.sector },
          { label: 'Country', value: programme.country },
          { label: 'Currency', value: programme.currency },
          {
            label: 'Contract Period',
            value: [
              programme.contractStart?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }),
              programme.contractEnd?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }),
            ].filter(Boolean).join(' → ') || '—',
          },
          {
            label: 'Created',
            value: programme.createdAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }),
          },
        ].map(({ label, value }) => (
          <div key={label} className="flex items-start justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#94a3b8' }}>{label}</p>
            <p className="text-xs text-right" style={{ color: '#1e293b', maxWidth: '60%' }}>{value}</p>
          </div>
        ))}

        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#94a3b8' }}>Status</p>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${style.className}`}>{style.label}</span>
        </div>
      </div>

      {/* Usage counts */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Orders', value: programme._count.orders },
          { label: 'Deliveries', value: programme._count.deliveries },
          { label: 'Demand Windows', value: programme._count.demandWindows },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-xl p-4 text-center" style={{ border: '1px solid #e2e8f0' }}>
            <p className="text-2xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{value}</p>
            <p className="text-[10px] font-semibold uppercase tracking-widest mt-0.5" style={{ color: '#94a3b8' }}>{label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Verify build**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/\(dashboard\)/programmes/
git commit -m "feat: add read-only programme settings page /programmes/[id]"
```

---

## Task 13: Run full test suite and final verification

- [ ] **Step 1: Run all tests**

```bash
cd apps/web && pnpm exec vitest run
```

Expected: all tests passing (tokens + whatsapp + allocation)

- [ ] **Step 2: Check TypeScript**

```bash
cd apps/web && pnpm exec tsc --noEmit 2>&1
```

Expected: no new errors

- [ ] **Step 3: Smoke test locally**

Start dev server if not running:
```bash
cd apps/web && pnpm dev
```

Visit in browser:
- `http://localhost:3000/dashboard` — verify demand window KPI strip appears when open windows exist
- `http://localhost:3000/deliveries` — verify delivery refs link to detail page
- `http://localhost:3000/participants/import` — verify CSV file picker renders
- `http://localhost:3000/demand-windows/new` — verify allocation preview button appears when units > 0

- [ ] **Step 4: Final commit**

```bash
git add -A
git status  # verify no .env files staged
git commit -m "chore: Sprint 5 complete — all workstreams implemented and verified"
```

---

## Environment Variables Checklist

Before testing WhatsApp notifications, add to `.env.local`:

```bash
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

Without these, all `sendWhatsApp` calls fall through silently (console.warn only). The app works without them.

---

## Test Coverage Summary

| File | Tests |
|------|-------|
| `lib/whatsapp.ts` | 5 — normalise phone number edge cases |
| `lib/allocation.ts` | 6 — even split, remainder, zero, single, empty throws, sum invariant |
| `lib/tokens.ts` | 8 — all existing + updated 30-day expiry |
