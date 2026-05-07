# Sprint 5: Complete Pipeline Design Spec

**Date:** 2026-05-07
**Branch:** feat/sprint4-demand-windows
**Status:** Approved — ready for implementation plan

---

## Goal

Close the full supply chain loop from demand window → order → dispatch → POD, add programme-level intelligence (auto-allocation, analytics, WhatsApp notifications), and activate multi-tenancy so NHSCP can onboard additional programmes without code changes.

---

## Architecture Overview

**Tech stack:** Next.js 14 App Router · Prisma 5 multiSchema · Supabase PostgreSQL · Twilio WhatsApp Business API

**Core principle:** Every state transition that matters to a participant or a programme manager fires a WhatsApp notification. Every allocation decision is recorded as JSON in the audit trail. The programme context is resolved once per request via `getProgrammeContext()` and threaded into all queries — no data leaks across programmes.

**Schema change:** One migration adds `quantityAllocated Int?` to `OrderLine`. All other Sprint 5 features use the existing schema. `contactPhone` already exists on `Participant`. `programmeId` already exists on all models.

---

## Workstream 1: Dispatch → POD Auto-Notify

**What it does:** When a dispatch is created and saved, the server action wraps creation + token generation + WhatsApp notification in a single `prisma.$transaction`. The participant receives a WhatsApp POD link immediately.

**Token behaviour:**
- Type: `POD`
- Expiry: 30 days from dispatch date (hard-expire)
- Single-use (consumed on submit, cannot be reused)

**Notification content:**
> "Hi [name], your order [ref] has been dispatched. Please confirm receipt here: [POD link]. This link expires in 30 days."

**Files:**
- `apps/web/app/(dashboard)/deliveries/new/actions.ts` — wrap existing dispatch creation in `$transaction`, call `sendWhatsApp()` after commit
- `apps/web/lib/whatsapp.ts` — new utility (see Workstream 6)

**Constraints:**
- If WhatsApp send fails, dispatch still commits (non-blocking)
- Log failed sends to console with participantId and error

---

## Workstream 2: Delivery Detail Page

**Route:** `/deliveries/[id]`

**Layout:**
- **Header band:** order ref, participant name, province, condom type + quantity, dispatch date
- **POD status panel:** two states only
  - `AWAITING` — grey badge, "Proof of delivery not yet received"
  - `SIGNED` — green badge, signee name, condition, timestamp, optional notes
- **Timeline strip:** 4 steps — Order Placed · Approved · Dispatched · POD Signed. Each step shows date when reached, greys out future steps.

**Data source:** Single Prisma query joining `Delivery → MagicToken → Order → OrderLine → Participant`

**Files:**
- `apps/web/app/(dashboard)/deliveries/[id]/page.tsx` — server component, fetches delivery with joins
- No new API routes — direct Prisma in server component

---

## Workstream 3: Bulk Participant CSV Import

**Route:** `/participants/import`

**Flow:**
1. File picker accepts `.csv` only
2. Client-side parse (Papa Parse) shows preview table: Name · Province · District · Phone · Status (new / update / error)
3. User clicks "Import [N] participants" → server action upserts by name (case-insensitive)
4. Result summary: N created, N updated, N skipped (errors shown inline)

**CSV format (header row required):**
```
name,province,district,contactPhone,email
```

**Seed file:** `docs/seed/participants.csv` — pre-filled with all 9 SA provinces + 52 districts, ready to import on any new programme.

**Upsert key:** `name` (case-insensitive trim). Phone and email update on match.

**Files:**
- `apps/web/app/(dashboard)/participants/import/page.tsx` — client component for CSV parse + preview
- `apps/web/app/(dashboard)/participants/import/actions.ts` — server action for upsert loop
- `docs/seed/participants.csv` — seed data

---

## Workstream 4: Demand Window Analytics

**Additions to existing demand window detail page `/demand-windows/[id]`:**

- **Absorption bar:** visual progress bar showing `totalOrdered / totalAllocated`. Colour: green ≥80%, amber 50–79%, red <50%.
- **Province breakdown table:** group order lines by participant province, show quantity ordered vs allocated per province.
- **Close guard modal:** when programme manager clicks "Close Window", modal shows: "X of Y participants have not ordered. Closing now will forfeit their allocation. Continue?" Requires explicit confirm.

**Files:**
- `apps/web/app/(dashboard)/demand-windows/[id]/page.tsx` — add absorption bar + province table + close guard modal
- No schema changes

---

## Workstream 5: Control Tower Live KPIs

**Route:** `/dashboard` (existing page, add KPI section above current content)

**5 KPI cards:**
1. **Open Demand Windows** — count of windows with `status = OPEN`
2. **Response Rate** — `orderedCount / participantCount` across all open windows (%)
3. **Units Allocated** — sum of `quantityAllocated` across open demand windows
4. **Units Ordered** — sum of `OrderLine.quantity` for orders in open windows
5. **PODs Pending** — dispatched deliveries with no signed POD token

**Order Pipeline panel:** Kanban-style strip showing counts per status: `PENDING → APPROVED → DISPATCHED → DELIVERED`

**Recent Orders table:** Last 10 orders. Columns: ref, participant, province, units, status, date.

**Data:** All values computed server-side in the dashboard page server component using grouped Prisma aggregates. No polling — revalidates on navigation.

**Files:**
- `apps/web/app/(dashboard)/dashboard/page.tsx` — add KPI section, pipeline strip, recent orders table

---

## Workstream 6: WhatsApp Notifications via Twilio

**Utility:** `apps/web/lib/whatsapp.ts`

```typescript
// Sends a WhatsApp message via Twilio. Returns silently if env vars not configured.
export async function sendWhatsApp(to: string, body: string): Promise<void>
```

- Uses `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` env vars
- `to` must be in E.164 format (`+27...`). Function normalises SA numbers (strip leading 0, prepend +27).
- Falls back silently (console.warn) if any env var is missing — never throws
- Body is free-form for now; Meta template approval required before production use

**Notification events (4 total):**
1. **Demand window opens** → WhatsApp all participants with order link + deadline
2. **Demand window closing soon** (24h before deadline) → reminder to participants who have not ordered
3. **Order dispatched** → POD link (see Workstream 1)
4. **POD received** → confirmation to participant: "Receipt confirmed. Thank you."

**Env vars to add to `.env.local` and Vercel:**
```
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

**Files:**
- `apps/web/lib/whatsapp.ts` — new utility
- `apps/web/app/(dashboard)/demand-windows/new/actions.ts` — call `sendWhatsApp()` on open
- `apps/web/app/(dashboard)/demand-windows/[id]/actions.ts` — call `sendWhatsApp()` for reminder trigger
- `apps/web/app/(dashboard)/deliveries/new/actions.ts` — call `sendWhatsApp()` on dispatch (see WS1)
- `apps/web/app/pod/[token]/actions.ts` — call `sendWhatsApp()` on POD submit

---

## Workstream 7: Auto-Allocation Engine

**Schema migration:** `20260507000000_sprint5`
```sql
ALTER TABLE "public"."OrderLine" ADD COLUMN "quantityAllocated" INTEGER;
```

**Algorithm: Proportional Equitable Distribution**
- Input: total stock available for window, list of participants
- Base allocation = `Math.floor(totalStock / participantCount)`
- Remainder distributed one unit per participant starting from alphabetical order
- Result: every participant gets within 1 unit of every other participant (PFMA equitable distribution requirement)

**UI — Allocation Preview Modal:**
Triggered from demand window create/edit form.
- Shows table: participant name, province, calculated allocation
- "Confirm Allocation" button writes `quantityAllocated` to all OrderLines for this window
- Cannot close window without confirmed allocation

**Audit trail:**
- `DemandWindow.allocationAudit` stored as JSON (existing `Json?` field if present, else add in migration)
- Records: `{ allocatedAt, allocatedBy, totalStock, participantCount, perParticipant, remainder, method: "proportional" }`

**Files:**
- `prisma/schema.prisma` — add `quantityAllocated Int?` to `OrderLine` model
- `prisma/migrations/20260507000000_sprint5/migration.sql` — ALTER TABLE
- `apps/web/lib/allocation.ts` — new: `calculateAllocation(totalStock, participants)` pure function
- `apps/web/app/(dashboard)/demand-windows/new/page.tsx` — add allocation preview modal
- `apps/web/app/(dashboard)/demand-windows/new/actions.ts` — write `quantityAllocated` on confirm

---

## Workstream 8: Programme Multi-Tenancy Activation

**Utility:** `apps/web/lib/programme.ts`

```typescript
// Resolves the active programme for the current authenticated user.
// Reads from UserProgrammeAccess, returns first active programme.
// Throws redirect('/programmes/select') if user has no active programme.
export async function getProgrammeContext(): Promise<{ programmeId: string; programmeName: string }>
```

**Query filtering:** Every dashboard server component and server action calls `getProgrammeContext()` and appends `where: { programmeId }` to all Prisma queries. This ensures data isolation across programmes without row-level security changes at the DB layer.

**Programme settings page — `/programmes/[id]`:**
- Read-only page (no editing in Sprint 5)
- Shows: programme name, country, organisation, created date, active status
- Accessible from user menu

**Onboarding a new programme (manual, no UI in Sprint 5):**
1. Insert row into `Programme` table
2. Insert row into `UserProgrammeAccess` linking admin user to programme
3. Import participants via CSV import (Workstream 3)
4. Create first demand window

**Files:**
- `apps/web/lib/programme.ts` — new utility
- `apps/web/app/(dashboard)/programmes/[id]/page.tsx` — read-only programme settings page
- All dashboard page.tsx and actions.ts files — add `getProgrammeContext()` call + `programmeId` filter

---

## Data Flow Summary

```
Programme Manager
  → Opens Demand Window
    → sendWhatsApp() to all participants (order link)
    → calculateAllocation() preview modal
    → Confirm allocation writes quantityAllocated to OrderLines

Participant
  → Receives WhatsApp → clicks link → /order/[token]
  → Submits order

Programme Manager
  → /dashboard Control Tower shows live KPIs
  → /demand-windows/[id] shows absorption + province breakdown
  → Creates dispatch → sendWhatsApp() POD link to participant

Participant
  → Receives WhatsApp → clicks link → /pod/[token]
  → Signs POD → sendWhatsApp() confirmation

Programme Manager
  → /deliveries/[id] shows delivery detail + timeline
  → Control Tower: PODs Pending count decrements
```

---

## PFMA Compliance Notes

- Equitable distribution enforced algorithmically (proportional, audited)
- Allocation audit JSON on DemandWindow provides immutable record
- Magic tokens are single-use, hard-expire — no duplicate submissions
- All state transitions timestamped in DB
- No allocation can be changed after window closes (guard modal warns before close)

---

## Environment Variables Required

```
# Existing
DATABASE_URL=
DIRECT_URL=
NEXTAUTH_SECRET=
NEXTAUTH_URL=

# Sprint 5 additions
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

---

## Out of Scope (Sprint 5)

- Meta message template approval workflow (manual process, documented separately)
- Multi-language WhatsApp messages
- Programme self-service onboarding UI
- Stock inventory management
- Reporting / exports
- Mobile-optimised POD flow improvements
