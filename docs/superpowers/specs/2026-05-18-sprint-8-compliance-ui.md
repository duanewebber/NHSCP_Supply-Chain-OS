# Sprint 8: Compliance UI Implementation Spec

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Surface Sprint 7's PFMA compliance data (B-BBEE, CSD, AuditLog) through three UI additions: a Supplier Compliance page, an Audit Log page, and a compliance summary strip on the Control Tower dashboard.

**Architecture:** Two new Server Component pages under `app/(dashboard)/`, one Server Action for compliance edits, three new Prisma queries on the existing dashboard page. No new schema changes required — all fields exist from Sprint 7.

**Tech Stack:** Next.js 14 App Router · Server Components · Server Actions · Prisma 6 · Tailwind CSS · existing `requireAdmin()` auth pattern

---

## Scope

| Feature | Route | Roles |
|---------|-------|-------|
| Supplier Compliance page | `/compliance` | SUPER_ADMIN (read + edit), NATIONAL_TREASURY_OBSERVER (read) |
| Audit Log page | `/audit` | SUPER_ADMIN only |
| Control Tower compliance strip | `/dashboard` | All existing dashboard roles |

---

## 1. Supplier Compliance Page — `/compliance`

### Route & Files

- `app/(dashboard)/compliance/page.tsx` — Server Component
- `app/(dashboard)/compliance/actions.ts` — `updateSupplierCompliance()` Server Action

### KPI Cards (3 columns above table)

Computed from a single `prisma.supplier.findMany()` call:

| Card | Query | Sub-label |
|------|-------|-----------|
| B-BBEE Compliant | count where `bbbeeLevel IN (LEVEL_1, LEVEL_2, LEVEL_3, LEVEL_4, EME, QSE)` | "of 25 · Level ≤4, EME or QSE" |
| CSD Registered | count where `csdNumber IS NOT NULL` | "of 25 · Central Supplier Database" |
| Avg PPPFA Points | weighted avg from PPPFA points map | "portfolio preference score" |

### PPPFA Points Map

```ts
const PPPFA_POINTS: Record<BbbeeLevel, number> = {
  LEVEL_1: 20, LEVEL_2: 18, LEVEL_3: 16, LEVEL_4: 12,
  LEVEL_5: 8,  LEVEL_6: 6,  LEVEL_7: 4,  LEVEL_8: 2,
  EME: 20, QSE: 20, NON_COMPLIANT: 0,
}
```

### Supplier Table Columns

| Column | Field | Notes |
|--------|-------|-------|
| Supplier | `supplierCode` + `name` | SA manufacturer badge if `saLocalManufacturer` |
| CSD Number | `csdNumber` | Grey "—" if null |
| B-BBEE Level | `bbbeeLevel` | Colour-coded badge: Level 1–2 = green, 3–4 = amber, 5–8 = red, EME/QSE = blue, NON_COMPLIANT = red, null = grey "—" |
| PPPFA Points | computed from `PPPFA_POINTS[bbbeeLevel]` | "—" if no level |
| Expiry | `bbbeeExpiryDate` | Red if expired or within 60 days; grey "—" if null |
| Actions | Edit button | SUPER_ADMIN only — expands row inline |

Ordered by `supplierCode ASC`.

### Inline Edit (SUPER_ADMIN only)

- Edit button per row reveals an inline form within the same row
- Fields: `csdNumber` (text, pattern `MAAA[0-9]{7}`), `bbbeeLevel` (select), `bbbeeExpiryDate` (date)
- Submits to `updateSupplierCompliance(supplierId, formData)` Server Action
- Action: validates SUPER_ADMIN role, updates supplier record, calls `audit({ action: 'UPDATE', entityType: 'Supplier', ... })`, calls `revalidatePath('/compliance')`
- No separate edit page — inline only

### Role Gate

```ts
// page.tsx
const supabase = createClient()
const { data: { user } } = await supabase.auth.getUser()
const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
if (!profile || !['SUPER_ADMIN', 'NATIONAL_TREASURY_OBSERVER'].includes(profile.role)) {
  redirect('/dashboard')
}
const isAdmin = profile.role === 'SUPER_ADMIN'
```

---

## 2. Audit Log Page — `/audit`

### Route & Files

- `app/(dashboard)/audit/page.tsx` — Server Component

### Role Gate

SUPER_ADMIN only — `requireAdmin()` (existing helper).

### URL Params

| Param | Values | Default |
|-------|--------|---------|
| `action` | any `AuditAction` value or omitted | all actions |
| `page` | integer ≥ 1 | 1 |

### Filter Bar

Single `<select>` dropdown: "All actions" + each of the 13 `AuditAction` enum values. On change, submits a GET form (no JS required). Selected value highlighted.

### Table Columns

| Column | Field | Notes |
|--------|-------|-------|
| Timestamp | `createdAt` | `toLocaleString('en-ZA')` — date + time |
| Action | `action` | Colour-coded badge: CREATE=blue, APPROVE=green, REJECT/DELETE=red, DISPATCH/DELIVER=orange, LOGIN/LOGOUT=slate, others=purple |
| Entity | `entityType` + `entityId` | "Order · ORD-GP-202506-00001" |
| User | `userEmail` | "System" if null |
| Notes | `notes` | Truncated to 60 chars; em dash if null |

### Pagination

- 50 rows per page
- Prisma: `take: 50, skip: (page - 1) * 50, orderBy: { createdAt: 'desc' }`
- Total count via `prisma.auditLog.count({ where })` (same filter)
- "← Previous" / "Next →" links built from URL params
- "Page X of Y · Z total entries" label

### Row Expansion (before/after detail)

```html
<details>
  <summary>Row content...</summary>
  <pre class="font-mono text-xs p-3 bg-slate-50 rounded">
    { before: {...}, after: {...} }
  </pre>
</details>
```

Zero JavaScript — native `<details>`/`<summary>`. Before/after rendered as formatted JSON.

---

## 3. Control Tower Compliance Strip

### Location

`app/(dashboard)/dashboard/page.tsx` — new 3-column grid between existing 5-card KPI strip and the demand windows section.

### Three additional Prisma queries (added to existing `Promise.all`)

```ts
prisma.supplier.count({
  where: { active: true, bbbeeLevel: { in: ['LEVEL_1','LEVEL_2','LEVEL_3','LEVEL_4','EME','QSE'] } },
}),
prisma.supplier.count({
  where: { active: true, csdNumber: { not: null } },
}),
prisma.auditLog.count({
  where: { createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
}),
```

### Strip Layout

3-column `CompactKpi` grid using the existing `CompactKpi` component:

| Label | Value | Sub | Accent | Link |
|-------|-------|-----|--------|------|
| B-BBEE Compliant | `X / 25` | "Level ≤4, EME or QSE" | green | `/compliance` |
| CSD Registered | `X / 25` | "Central Supplier Database" | blue | `/compliance` |
| Audit Events | count (24h) | "last 24 hours" | purple | `/audit` |

Cards are wrapped in `<Link>` so they navigate to the relevant page on click.

---

## 4. Sidebar Navigation

Add two entries to the existing `DashboardNav` component:

| Label | Route | Icon | Role visibility |
|-------|-------|------|----------------|
| Compliance | `/compliance` | shield icon | SUPER_ADMIN + NATIONAL_TREASURY_OBSERVER |
| Audit Log | `/audit` | list icon | SUPER_ADMIN only |

Role-based nav visibility follows the same pattern as existing role checks in `DashboardNav`.

---

## 5. Testing

No new schema — no migration tests needed. Unit tests for:

- `getPppfaPoints(level: BbbeeLevel | null): number` — pure function extracted to `lib/pppfa.ts`, tested for all 11 enum values + null
- `updateSupplierCompliance` action — mock Prisma, test role guard rejects non-admin, test valid update calls `prisma.supplier.update` with correct data

Existing 62 tests must continue to pass.

---

## 6. No Schema Changes

All fields used in this sprint exist in the database from Sprint 7:
- `Supplier.csdNumber`, `Supplier.bbbeeLevel`, `Supplier.bbbeeExpiryDate`, `Supplier.pppfaPoints`
- `AuditLog` table (all columns)

No migration required.
