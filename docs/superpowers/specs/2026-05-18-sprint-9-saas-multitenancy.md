# Sprint 9: SaaS Multi-Tenancy Design Spec

**Goal:** Enable the platform to serve multiple independent supply chain programmes simultaneously. A logged-in user sees only the data for their active programme. SUPER_ADMIN can switch between all programmes. A second real programme (NACOSA ARV) is seeded to validate isolation end-to-end.

**Architecture:** Cookie-based programme context. Middleware reads `nhscp-prog` cookie, validates access, and injects `X-Programme-Id` header. All Server Components and Server Actions call `getProgrammeId()` from `lib/programme.ts` instead of the current hardcoded string. No route restructure required.

**Tech Stack:** Next.js 14 App Router · Server Components · Server Actions · Prisma 6 · `next/headers` · httpOnly cookie

---

## Scope

| Feature | Files | Roles |
|---------|-------|-------|
| Programme context layer | `lib/programme.ts`, `middleware.ts` | All authenticated users |
| Programme picker | `app/(auth)/select-programme/page.tsx` | All authenticated users |
| Nav programme switcher | `components/DashboardNav.tsx` | All authenticated users |
| Programme list + create | `app/(dashboard)/programmes/page.tsx`, `programmes/new/` | SUPER_ADMIN |
| User assignment | `app/(dashboard)/programmes/[id]/page.tsx` (extend) | SUPER_ADMIN |
| Fix hardcoded IDs | 5 existing files | — |
| Second programme seed | `packages/database/prisma/seed.ts` | — |

---

## 1. Programme Context Layer

### `apps/web/lib/programme.ts` (replace existing)

Export two functions:

```ts
/**
 * Read the active programmeId from the X-Programme-Id request header.
 * Call only from Server Components and Server Actions (after middleware runs).
 * Throws if the header is missing — should never happen post-middleware.
 */
export function getProgrammeId(): string

/**
 * Return full programme record for display (name, shortName, contractRef).
 * Cached per-request via React cache().
 */
export const getProgramme: () => Promise<Programme>
```

`getProgrammeId()` reads from `next/headers`:
```ts
import { headers } from 'next/headers'
export function getProgrammeId(): string {
  const id = headers().get('X-Programme-Id')
  if (!id) throw new Error('X-Programme-Id header missing — middleware did not run')
  return id
}
```

`getProgramme()` calls `prisma.programme.findUniqueOrThrow({ where: { id: getProgrammeId() } })`.

Keep the existing `ProgrammeContext` interface for backwards compatibility but mark it deprecated — callers should migrate to `getProgrammeId()`.

### `apps/web/middleware.ts` (extend)

After the existing Supabase auth check, add programme context injection:

```
1. Read nhscp-prog cookie from request
2. If route is /select-programme, /login, /register, /api/*, /order/*, /pod/* → skip (pass through)
3. If no cookie:
   - If user has exactly 1 active programme → set cookie to that programmeId, inject header, continue
   - If user has 0 or ≥2 programmes → redirect to /select-programme
   - If SUPER_ADMIN → redirect to /select-programme (must choose)
4. If cookie present:
   - If SUPER_ADMIN → trust it (no DB access check), inject header, continue
   - Else → verify UserProgrammeAccess row exists for (userId, programmeId) with active programme
     - Valid → inject X-Programme-Id header, continue
     - Invalid (stale/deleted access) → clear cookie, redirect to /select-programme
```

The DB check (step 4 non-admin) uses a single `prisma.userProgrammeAccess.count()` query — fast.

**Cookie spec:**
- Name: `nhscp-prog`
- Value: programmeId string (e.g. `prog_rt75_2025`)
- httpOnly: true
- SameSite: Lax
- Path: /
- MaxAge: 30 days

---

## 2. Programme Picker — `/select-programme`

**Route:** `app/(auth)/select-programme/page.tsx` — Server Component, no layout wrapper (full-page)

**Behaviour:**
- Fetch all programmes the user has access to (via `UserProgrammeAccess`; SUPER_ADMIN gets all `status: ACTIVE` programmes)
- If only 1 programme — this page should never be reached (middleware auto-sets cookie), but render it anyway as a fallback
- If 0 programmes — show "No programmes assigned. Contact your administrator." — no cards

**Layout:**
- Centred page, NHSCP brand header
- Card grid (2-col on desktop, 1-col mobile): one card per programme
- Each card shows: programme name (large), shortName chip, contractRef, sector icon, status pill, user's role on this programme
- Cards are `<form>` elements with a hidden `programmeId` input — submit calls `selectProgramme(programmeId)` Server Action
- Server Action sets the `nhscp-prog` cookie and redirects to `/dashboard`
- No submit button — `form.requestSubmit()` fires on card click via a zero-JS `<button type="submit">` that fills the entire card

**Sector icons** (inline SVG):
- HEALTH: heart/cross
- IT: chip
- FLEET: truck
- CONSTRUCTION: hard hat
- STATIONERY: pencil
- SECURITY: shield
- OTHER: grid

---

## 3. Nav Programme Switcher

**Component:** `apps/web/components/DashboardNav.tsx` (extend)

Replace the current hardcoded brand block:
```
NHSCP / RT75-2025 · PILOT
```

With a dynamic programme chip. The layout.tsx already fetches the user profile — extend it to also fetch:
1. The active programme record (name, contractRef, shortName) via `getProgramme()`
2. Count of other accessible programmes (`userProgrammeAccess.count` or all programmes for SUPER_ADMIN)

Pass `programme: { name: string; shortName: string | null; contractRef: string }` and `canSwitch: boolean` as props to `DashboardNav`.

**Switcher UI:**
```
┌──────────────────────────────┐
│ [icon] NACOSA ARV            │
│        NACOSA-ARV-2026   ⇄  │
└──────────────────────────────┘
```
- If `canSwitch` is true, the entire block is a `<Link href="/select-programme">` with the ⇄ icon visible
- If `canSwitch` is false (only 1 programme), it's a static `<div>` — no icon, no hover
- The green house icon remains as the programme sector icon (swap for sector-appropriate icon later)

---

## 4. Programme Management

### `/programmes` — List page

**File:** `app/(dashboard)/programmes/page.tsx` (new — this route currently has only `[id]`)

SUPER_ADMIN only (`requireAdmin()`). Fetch all programmes ordered by `contractRef`.

Table columns: Name, Contract Ref, Sector, Status (badge), Start → End dates, User count (from `_count.userAccess`), Settings link.

"New Programme" button → `/programmes/new`.

### `/programmes/new` — Create page

**Files:**
- `app/(dashboard)/programmes/new/page.tsx` — form UI
- `app/(dashboard)/programmes/new/actions.ts` — `createProgramme` Server Action

Form fields:
| Field | Input | Validation |
|-------|-------|-----------|
| Contract Ref | text | required, unique |
| Name | text | required |
| Short Name | text | optional, max 20 chars |
| Sector | select | required, default HEALTH |
| Status | select | DRAFT/ACTIVE, default ACTIVE |
| Contract Start | date | required |
| Contract End | date | required, after start |
| Country | text | default ZA |
| Currency | text | default ZAR |

Server Action `createProgramme`:
1. `requireAdmin()`
2. Validate fields
3. `prisma.programme.create(...)`
4. `audit({ action: 'CREATE', entityType: 'Programme', entityId: newProgramme.id, ... })`
5. `redirect('/programmes')`

### `/programmes/[id]` — Detail + User Assignment

**Extend existing** `app/(dashboard)/programmes/[id]/page.tsx`:

Add a "Users" section below existing programme details:
- Table: email, role badge, "Remove" button (calls `removeUserFromProgramme` Server Action)
- Inline "Add User" form: email text input + role select + "Add" submit (calls `addUserToProgramme` Server Action)

**`app/(dashboard)/programmes/[id]/actions.ts`** (new):
```ts
addUserToProgramme(programmeId, formData):
  1. requireAdmin()
  2. Look up UserProfile by email — throw if not found
  3. upsert UserProgrammeAccess { userId, programmeId, role }
  4. audit(...)
  5. revalidatePath(`/programmes/${programmeId}`)

removeUserFromProgramme(programmeId, userId):
  1. requireAdmin()
  2. delete UserProgrammeAccess where { userId, programmeId }
  3. audit(...)
  4. revalidatePath(`/programmes/${programmeId}`)
```

---

## 5. Fix Hardcoded Programme IDs

Replace `programmeId: 'prog_rt75_2025'` in all 5 files:

| File | Change |
|------|--------|
| `app/(supplier)/supplier/page.tsx` | `getProgrammeId()` |
| `app/(supplier)/supplier/actions.ts` | `getProgrammeId()` |
| `app/(supplier)/supplier/declare/page.tsx` | `getProgrammeId()` |
| `app/(dashboard)/orders/actions.ts` | `getProgrammeId()` |
| `app/(dashboard)/funds/actions.ts` | `getProgrammeId()` |

The supplier routes are under `(supplier)` layout — middleware runs there too, so the header is available.

---

## 6. Second Programme Seed

Add to `packages/database/prisma/seed.ts`:

**Programme:** NACOSA ARV Supply Chain
```ts
{
  id: 'prog_nacosa_arv_2026',
  contractRef: 'NACOSA-ARV-2026',
  name: 'NACOSA ARV Supply Chain',
  shortName: 'NACOSA ARV',
  sector: 'HEALTH',
  status: 'ACTIVE',
  contractStart: new Date('2026-01-01'),
  contractEnd: new Date('2028-12-31'),
  country: 'ZA',
  currency: 'ZAR',
}
```

**Products (2 new):**
```ts
{ id: 'prod_arv_tld', name: 'TLD (Tenofovir/Lamivudine/Dolutegravir) 30-tablet pack', active: true }
{ id: 'prod_arv_abc3tc', name: 'Abacavir/Lamivudine 60-tablet pack (paediatric)', active: true }
```

**Contract lines:** 3 existing RT75 suppliers (Promed RT75-002, IHPS RT75-003, Empuma RT75-024) get ContractLines for the new programme + products with unit prices in ZAR.

**Test users:**
```ts
// NACOSA SUPPLIER_ADMIN — supplier@nacosa.co.za (Supabase auth + UserProfile + UserProgrammeAccess)
// NACOSA TREASURY_OBSERVER — treasury2@nacosa.co.za (Supabase auth + UserProfile + UserProgrammeAccess)
```

Note: Supabase auth users cannot be created via seed (no admin SDK access in seed context). Document test credentials in `docs/test-accounts.md` for manual creation. The `UserProfile` + `UserProgrammeAccess` rows ARE seeded (using known UUIDs, documented in test-accounts.md).

---

## 7. Testing

### Unit tests

**`lib/__tests__/programme.test.ts`**
- `getProgrammeId()` returns value when `X-Programme-Id` header present (mock `next/headers`)
- `getProgrammeId()` throws when header missing

**`app/(auth)/select-programme/__tests__/actions.test.ts`**
- `selectProgramme()` sets `nhscp-prog` cookie and redirects to `/dashboard`
- `selectProgramme()` rejects unauthenticated caller

**`app/(dashboard)/programmes/new/__tests__/actions.test.ts`**
- `createProgramme()` rejects non-admin
- `createProgramme()` creates programme with correct fields
- `createProgramme()` calls `audit()`

**`app/(dashboard)/programmes/[id]/__tests__/actions.test.ts`**
- `addUserToProgramme()` rejects non-admin
- `addUserToProgramme()` throws when email not found
- `addUserToProgramme()` creates `UserProgrammeAccess` row
- `removeUserFromProgramme()` rejects non-admin
- `removeUserFromProgramme()` deletes correct row

Existing 80 tests must continue to pass.

---

## 8. No Schema Changes

All models used in this sprint exist from Sprint 2:
- `Programme` — all fields present
- `UserProgrammeAccess` — all fields present
- `programmeId` FK — present on Order, Delivery, Fund, DemandWindow, ContractLine, SupplierStockDeclaration

No migration required.
