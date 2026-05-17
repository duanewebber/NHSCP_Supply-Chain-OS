# WhatsApp Stockout Bot — Design Spec

**Date:** 2026-05-17
**Sprint:** 6 (Phase 1 of WhatsApp two-way bot)

---

## Goal

Enable participants (programme distributors) to report stockouts via a single WhatsApp message. The system logs the alert, auto-replies with a reference number and ETA, fires an immediate WhatsApp notification to the programme manager, and surfaces open alerts on the control tower dashboard with one-click resolve.

## Architecture

```
Participant texts: "STOCKOUT male condoms Khayelitsha CHC CRITICAL"
         ↓
Twilio → POST /api/v1/whatsapp/inbound
         ↓
1. Validate X-Twilio-Signature
2. Lookup participant by normalised phone number
3. Parse message → intent + product + facility + urgency
4. Fuzzy match product → Product record
5. Fuzzy match facility → HealthFacility record
6. Write StockoutAlert (ref: SO-YYYYMMDD-XXXX)
         ↓
    ┌────┴──────┐
    ↓           ↓
Reply to      WhatsApp to
participant   programme manager
         ↓
Dashboard stockout alerts panel
```

**Approach:** Stateless webhook + keyword/fuzzy parsing. No conversation state. Every message is self-contained (power-user format).

---

## Data Model

### New: `StockoutAlert`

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
}

enum StockoutUrgency { CRITICAL URGENT NORMAL }
enum StockoutStatus  { OPEN ACKNOWLEDGED RESOLVED }
```

**Key decisions:**
- `rawMessage` always stored — coordinator sees original text even when parsing fails
- `productId` / `facilityId` nullable — failed fuzzy match is not a hard error; alert still fires
- Reference format: `SO-` + `YYYYMMDD` + 4-digit zero-padded daily sequence (e.g. `SO-20260517-0012`)

### Modified: `Programme`

```prisma
managerPhone  String?   // E.164 format, receives WhatsApp alerts
```

---

## File Structure

```
apps/web/
  app/api/v1/whatsapp/
    inbound/
      route.ts               # POST webhook handler
  lib/
    whatsapp-parser.ts       # Intent + fuzzy parsing
    stockout.ts              # createStockoutAlert(), resolveStockoutAlert()
  app/(dashboard)/dashboard/
    page.tsx                 # Add StockoutAlertsPanel
    StockoutAlertsPanel.tsx  # New component
    actions.ts               # resolveStockoutAlert server action
packages/database/prisma/
  schema.prisma              # StockoutAlert model + Programme.managerPhone
  migrations/                # New migration
```

---

## Parsing Logic (`lib/whatsapp-parser.ts`)

### Step 1 — Intent detection

| Trigger words | Intent |
|---|---|
| `STOCKOUT`, `OUT`, `STOCK OUT` (case-insensitive) | `StockoutIntent` |
| `HELP`, `HI`, `HELLO`, `?` | `HelpIntent` |
| anything else | `UnknownIntent` |

### Step 2 — Urgency extraction

Scan message for urgency keyword (after stripping intent word):

| Keyword | Urgency |
|---|---|
| `CRITICAL` | `CRITICAL` |
| `URGENT` | `URGENT` |
| `LOW` | `NORMAL` |
| _(none found)_ | `NORMAL` (default) |

### Step 3 — Product + facility extraction

Remainder string after stripping intent keyword + urgency keyword:

1. Query all active `Product` names from DB
2. Find longest product name that matches (case-insensitive `includes`) within remainder
3. Strip matched product string from remainder
4. Remainder becomes facility string
5. Query `HealthFacility` records with `name contains` (case-insensitive)
6. Take closest match (most words in common); null if no match

If both product and facility fail to match, `parsedProduct` and `parsedFacility` are stored as raw substrings. Alert still fires — coordinator sees raw message.

### Parse result shape

```typescript
type ParseResult =
  | { intent: 'STOCKOUT'; product: string | null; facility: string | null; urgency: StockoutUrgency }
  | { intent: 'HELP' }
  | { intent: 'UNKNOWN' }
```

---

## Webhook Handler (`app/api/v1/whatsapp/inbound/route.ts`)

```
POST /api/v1/whatsapp/inbound
  Body: application/x-www-form-urlencoded (Twilio format)
  Fields: From, Body, MessageSid, ...

Flow:
  1. Validate X-Twilio-Signature using TWILIO_AUTH_TOKEN + request URL
     → 403 if invalid

  2. Extract From (strip "whatsapp:" prefix) → normalise → lookup Participant
     → unknown: reply "You're not registered with NHSCP. Contact your programme coordinator." → 200

  3. Parse Body → ParseResult

  4a. StockoutIntent  → createStockoutAlert() → TwiML reply + manager WhatsApp
  4b. HelpIntent      → TwiML reply with HELP text
  4c. UnknownIntent   → TwiML reply "Not understood. Reply HELP for commands."

  5. Always return 200 with TwiML (Twilio retries on non-200)
```

**Twilio signature validation:** Manual HMAC-SHA1 (no Twilio SDK — consistent with existing `lib/whatsapp.ts` which uses raw fetch). Compute: `HMAC-SHA1(TWILIO_AUTH_TOKEN, url + sortedParams)`, compare to `X-Twilio-Signature` header using `crypto.timingSafeEqual`.

**Response format:** TwiML `<Response><Message>...</Message></Response>` for synchronous reply.

---

## Notification Logic (`lib/stockout.ts`)

### `createStockoutAlert()`

1. Generate reference number: count today's alerts + 1, zero-pad to 4 digits
2. Fuzzy match product + facility via Prisma
3. Write `StockoutAlert` record
4. Send participant reply (TwiML — returned to webhook, not sent separately)
5. Send manager WhatsApp via `sendWhatsApp()` to `Programme.managerPhone`
   — Programme lookup: `prisma.programme.findFirst({ where: { active: true } })` (single-programme assumption; multi-programme routing deferred to Sprint multi-prog)

### ETA by urgency

| Urgency | Participant ETA | Manager prefix |
|---|---|---|
| `CRITICAL` | 4 hours | 🚨 CRITICAL stockout |
| `URGENT` | 24 hours | ⚠️ URGENT stockout |
| `NORMAL` | 48 hours | 📋 Stockout reported |

### Participant reply template

```
✅ Stockout logged. Ref: SO-20260517-0012
Product: Male Condoms
Facility: Khayelitsha CHC
Urgency: CRITICAL
Expected response: 4 hours

Reply HELP for commands.
```

If product/facility parsing failed:
```
✅ Stockout logged. Ref: SO-20260517-0012
We'll review your message shortly.
Expected response: 48 hours
```

### Manager alert template

```
🚨 CRITICAL stockout reported

Ref: SO-20260517-0012
Product: Male Condoms
Facility: Khayelitsha CHC
Reported by: Batho Pele Group
Time: 17 May 2026, 17:04

Review at: https://nhscp.co.za/dashboard
```

### `resolveStockoutAlert(id, resolvedBy)`

1. Update `status = RESOLVED`, set `resolvedAt`, `resolvedBy`
2. Send participant WhatsApp: *"✅ SO-20260517-0012 has been resolved. Contact your programme coordinator with questions."*

---

## Dashboard Changes

### `StockoutAlertsPanel` component

- Fetched server-side in `dashboard/page.tsx` alongside existing queries
- Query: `StockoutAlert` where `status IN [OPEN, ACKNOWLEDGED]`, ordered by urgency (`CRITICAL` first) then `createdAt` desc
- Panel hidden entirely when zero open alerts
- Shows max 5 alerts; "View all" links to future `/stockout-alerts` page (out of scope this sprint)

### Alert row

```
[urgency badge] [product] · [facility]          [time ago]
                [ref number] · [participant name]  [Resolve]
```

- Urgency badge colours: CRITICAL = red, URGENT = amber, NORMAL = slate
- **Resolve button** → server action `resolveStockoutAlert(id)` → revalidates dashboard

### Nav sidebar

- Add open alert count badge next to "Dashboard" link
- Badge hidden when count = 0

---

## Error Handling

| Scenario | Behaviour |
|---|---|
| Unknown phone number | Reply: not registered. No alert created. |
| Product not matched | Alert created with `productId=null`, `parsedProduct` = raw substring |
| Facility not matched | Alert created with `facilityId=null`, `parsedFacility` = raw substring |
| `managerPhone` not set on Programme | Skip manager WhatsApp, log warning — alert still created |
| Twilio signature invalid | Return 403, no processing |
| Prisma write fails | Return 500 — Twilio retries; idempotency via `MessageSid` check |

---

## Environment Variables

```bash
TWILIO_ACCOUNT_SID=          # existing
TWILIO_AUTH_TOKEN=           # existing
TWILIO_WHATSAPP_FROM=        # existing
TWILIO_WEBHOOK_URL=          # full public URL for signature validation
                             # e.g. https://nhscp.co.za/api/v1/whatsapp/inbound
```

`managerPhone` is stored per-Programme in the DB (set via programme settings page).

---

## Out of Scope (this sprint)

- Consumption reporting via WhatsApp (Sprint 6b)
- Delivery confirmation via WhatsApp reply (Sprint 6c)
- `/stockout-alerts` full list page
- Stockout resolution notes / audit trail UI
- Multi-product stockout in one message
- Automated escalation if alert unresolved after ETA
