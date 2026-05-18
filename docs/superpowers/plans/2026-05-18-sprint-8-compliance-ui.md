# Sprint 8: Compliance UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Supplier Compliance page, an Audit Log page, and a compliance summary strip on the Control Tower dashboard, surfacing Sprint 7's B-BBEE/CSD/AuditLog data.

**Architecture:** Three new Server Component pages under `app/(dashboard)/`, one Server Action for compliance edits, a pure PPPFA utility library, and targeted additions to `DashboardNav` and the existing dashboard page. No schema changes.

**Tech Stack:** Next.js 14 App Router · Server Components · Server Actions · Prisma 6 · Tailwind CSS · Vitest 4.1.6

---

## File Map

| File | Change | Responsibility |
|------|--------|---------------|
| `apps/web/lib/pppfa.ts` | Create | PPPFA points map + `getPppfaPoints()` pure function |
| `apps/web/lib/__tests__/pppfa.test.ts` | Create | 12 unit tests for `getPppfaPoints` |
| `apps/web/app/(dashboard)/layout.tsx` | Modify | Fetch `userRole` from profile, pass to `DashboardNav` |
| `apps/web/components/DashboardNav.tsx` | Modify | Accept `userRole` prop, role-filter new Compliance + Audit Log items |
| `apps/web/app/(dashboard)/compliance/page.tsx` | Create | Supplier B-BBEE/CSD table, KPI cards, inline edit for SUPER_ADMIN |
| `apps/web/app/(dashboard)/compliance/actions.ts` | Create | `updateSupplierCompliance()` Server Action |
| `apps/web/lib/__tests__/compliance-actions.test.ts` | Create | Tests for `updateSupplierCompliance` |
| `apps/web/app/(dashboard)/audit/page.tsx` | Create | Paginated AuditLog table, action filter |
| `apps/web/app/(dashboard)/dashboard/page.tsx` | Modify | Add 3 compliance queries + strip render |

---

## Task 1: PPPFA Utility Library

**Files:**
- Create: `apps/web/lib/pppfa.ts`
- Create: `apps/web/lib/__tests__/pppfa.test.ts`

**Context:** PPPFA 2022 Regulation 4 defines preference points per B-BBEE level used in public procurement scoring. This pure function is used by the compliance page KPIs and table.

- [ ] **Step 1: Write the failing tests**

Create `apps/web/lib/__tests__/pppfa.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { getPppfaPoints, PPPFA_POINTS } from '../pppfa'
import type { BbbeeLevel } from '@prisma/client'

describe('getPppfaPoints', () => {
  it('returns 20 for LEVEL_1', () => {
    expect(getPppfaPoints('LEVEL_1')).toBe(20)
  })
  it('returns 18 for LEVEL_2', () => {
    expect(getPppfaPoints('LEVEL_2')).toBe(18)
  })
  it('returns 16 for LEVEL_3', () => {
    expect(getPppfaPoints('LEVEL_3')).toBe(16)
  })
  it('returns 12 for LEVEL_4', () => {
    expect(getPppfaPoints('LEVEL_4')).toBe(12)
  })
  it('returns 8 for LEVEL_5', () => {
    expect(getPppfaPoints('LEVEL_5')).toBe(8)
  })
  it('returns 6 for LEVEL_6', () => {
    expect(getPppfaPoints('LEVEL_6')).toBe(6)
  })
  it('returns 4 for LEVEL_7', () => {
    expect(getPppfaPoints('LEVEL_7')).toBe(4)
  })
  it('returns 2 for LEVEL_8', () => {
    expect(getPppfaPoints('LEVEL_8')).toBe(2)
  })
  it('returns 20 for EME', () => {
    expect(getPppfaPoints('EME')).toBe(20)
  })
  it('returns 20 for QSE', () => {
    expect(getPppfaPoints('QSE')).toBe(20)
  })
  it('returns 0 for NON_COMPLIANT', () => {
    expect(getPppfaPoints('NON_COMPLIANT')).toBe(0)
  })
  it('returns 0 for null', () => {
    expect(getPppfaPoints(null)).toBe(0)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test -- --reporter=verbose 2>&1 | grep -A5 "pppfa"
```

Expected: FAIL — `Cannot find module '../pppfa'`

- [ ] **Step 3: Create the utility**

Create `apps/web/lib/pppfa.ts`:

```typescript
import type { BbbeeLevel } from '@prisma/client'

export const PPPFA_POINTS: Record<BbbeeLevel, number> = {
  LEVEL_1:       20,
  LEVEL_2:       18,
  LEVEL_3:       16,
  LEVEL_4:       12,
  LEVEL_5:        8,
  LEVEL_6:        6,
  LEVEL_7:        4,
  LEVEL_8:        2,
  EME:           20,
  QSE:           20,
  NON_COMPLIANT:  0,
}

/**
 * Return PPPFA 2022 preference points for a given B-BBEE level.
 * Returns 0 for null (no level on record).
 */
export function getPppfaPoints(level: BbbeeLevel | null | undefined): number {
  if (!level) return 0
  return PPPFA_POINTS[level] ?? 0
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test -- --reporter=verbose 2>&1 | grep -E "pppfa|PASS|FAIL"
```

Expected: 12 tests pass.

- [ ] **Step 5: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
git add apps/web/lib/pppfa.ts apps/web/lib/__tests__/pppfa.test.ts
git commit -m "feat: PPPFA 2022 points utility — getPppfaPoints()"
```

---

## Task 2: Role-Aware Navigation

**Files:**
- Modify: `apps/web/app/(dashboard)/layout.tsx`
- Modify: `apps/web/components/DashboardNav.tsx`

**Context:** `DashboardNav` currently shows all items to all users and only receives `userEmail`. It needs to accept a `userRole` prop so the new Compliance and Audit Log items can be filtered by role. The layout is a Server Component that can fetch the profile.

- [ ] **Step 1: Update layout.tsx to fetch role and pass it**

Read the current `apps/web/app/(dashboard)/layout.tsx` first. Then replace it entirely with:

```typescript
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import DashboardNav from '@/components/DashboardNav'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
    select: { role: true },
  })

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#f1f5f9' }}>
      <DashboardNav userEmail={user.email ?? ''} userRole={profile?.role ?? 'FACILITY_MANAGER'} />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top context bar */}
        <header className="flex-shrink-0 flex items-center px-6 gap-4" style={{ height: '40px', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: '#22c55e' }} />
            <span className="text-xs font-medium" style={{ color: '#64748b' }}>Live · Gauteng Pilot</span>
          </div>
          <span style={{ color: '#e2e8f0' }}>|</span>
          <span className="text-xs" style={{ color: '#94a3b8' }}>National Health Sector Condom Programme</span>
          <span style={{ color: '#e2e8f0' }}>|</span>
          <span className="text-xs font-mono" style={{ color: '#94a3b8' }}>Contract RT75-2025</span>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs font-mono" style={{ color: '#94a3b8' }}>NDoH · National Treasury</span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="p-5 max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Update DashboardNav to accept userRole + add new nav items**

Read `apps/web/components/DashboardNav.tsx` first. Then make these targeted changes:

**2a.** Change the function signature from:
```typescript
export default function DashboardNav({ userEmail }: { userEmail: string }) {
```
To:
```typescript
export default function DashboardNav({ userEmail, userRole }: { userEmail: string; userRole: string }) {
```

**2b.** Change the `NAV_SECTIONS` type and definition. Replace the `NAV_SECTIONS` constant with:

```typescript
type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; roles?: string[] }
type NavSection = { label: string; items: NavItem[] }

const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Operations',
    items: [
      { href: '/dashboard',   label: 'Control Tower', icon: HomeIcon      },
      { href: '/orders',      label: 'Orders',        icon: ClipboardIcon },
      { href: '/inventory',   label: 'Inventory',     icon: BoxIcon       },
      { href: '/facilities',  label: 'Facilities',    icon: BuildingIcon  },
      { href: '/deliveries',  label: 'Deliveries',    icon: TruckIcon     },
    ],
  },
  {
    label: 'Demand',
    items: [
      { href: '/participants',        label: 'Participants',   icon: ParticipantsIcon },
      { href: '/participants/import', label: 'Import CSV',     icon: UploadIcon       },
      { href: '/demand-windows',      label: 'Demand Windows', icon: WindowIcon       },
    ],
  },
  {
    label: 'Finance',
    items: [
      { href: '/funds',       label: 'Donor Funds',   icon: FundIcon        },
      { href: '/consumption', label: 'Consumption',   icon: ConsumptionIcon },
    ],
  },
  {
    label: 'Reporting',
    items: [
      { href: '/reports',   label: 'Reports',       icon: ChartIcon    },
      { href: '/treasury',  label: 'Treasury View', icon: TreasuryIcon },
    ],
  },
  {
    label: 'Compliance',
    items: [
      { href: '/compliance', label: 'Compliance',  icon: ShieldIcon, roles: ['SUPER_ADMIN', 'NATIONAL_TREASURY_OBSERVER'] },
      { href: '/audit',      label: 'Audit Log',   icon: ListIcon,   roles: ['SUPER_ADMIN'] },
    ],
  },
]
```

**2c.** Update the nav render loop to filter by role. Replace the inner `section.items.map(...)` block:

```typescript
{section.items
  .filter(item => !item.roles || item.roles.includes(userRole))
  .map(({ href, label, icon: Icon }) => {
    const active = pathname === href || pathname.startsWith(href + '/')
    return (
      <Link
        key={href}
        href={href}
        className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all"
        style={active
          ? { background: '#1e293b', color: '#f1f5f9', borderLeft: '2px solid #2a8c31' }
          : { color: '#64748b', borderLeft: '2px solid transparent' }
        }
        onMouseEnter={e => { if (!active) { (e.currentTarget as HTMLElement).style.color = '#cbd5e1'; (e.currentTarget as HTMLElement).style.background = '#1e293b' } }}
        onMouseLeave={e => { if (!active) { (e.currentTarget as HTMLElement).style.color = '#64748b'; (e.currentTarget as HTMLElement).style.background = 'transparent' } }}
      >
        <Icon className="w-4 h-4 flex-shrink-0" style={{ color: active ? '#4ade80' : '#475569' } as React.CSSProperties} />
        {label}
      </Link>
    )
  })}
```

**2d.** Add `ShieldIcon` and `ListIcon` inline SVG components at the bottom of the file (with the other icon functions):

```typescript
function ShieldIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <svg className={className} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
}
function ListIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <svg className={className} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
}
```

- [ ] **Step 3: Run the full test suite to confirm nothing broke**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test 2>&1 | tail -10
```

Expected: all tests pass (74 passing — 62 existing + 12 new PPPFA tests).

- [ ] **Step 4: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
git add apps/web/app/"(dashboard)"/layout.tsx apps/web/components/DashboardNav.tsx
git commit -m "feat: role-aware nav — Compliance and Audit Log items"
```

---

## Task 3: Supplier Compliance Page + Server Action

**Files:**
- Create: `apps/web/app/(dashboard)/compliance/page.tsx`
- Create: `apps/web/app/(dashboard)/compliance/actions.ts`
- Create: `apps/web/lib/__tests__/compliance-actions.test.ts`

**Context:** Shows all 25 RT75 suppliers with B-BBEE level, CSD number, PPPFA points. SUPER_ADMIN sees an Edit form per row (using `<details>`). NATIONAL_TREASURY_OBSERVER sees read-only. `updateSupplierCompliance` is the Server Action.

- [ ] **Step 1: Write failing tests for the Server Action**

Create `apps/web/lib/__tests__/compliance-actions.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies before importing the action
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userProfile: { findUnique: vi.fn() },
    supplier: { findUnique: vi.fn(), update: vi.fn() },
  },
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }) },
  }),
}))
vi.mock('@/lib/audit', () => ({ audit: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))

import { prisma } from '@/lib/prisma'
import { updateSupplierCompliance } from '../../app/(dashboard)/compliance/actions'

describe('updateSupplierCompliance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('throws Unauthorized if user is not SUPER_ADMIN', async () => {
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({
      id: 'user-1', role: 'NATIONAL_TREASURY_OBSERVER', active: true,
    } as any)
    const formData = new FormData()
    formData.set('csdNumber', 'MAAA0100001')
    await expect(updateSupplierCompliance('sup-1', formData)).rejects.toThrow('Unauthorized')
  })

  it('calls prisma.supplier.update with correct data for SUPER_ADMIN', async () => {
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({
      id: 'user-1', role: 'SUPER_ADMIN', active: true,
    } as any)
    vi.mocked(prisma.supplier.findUnique).mockResolvedValue({
      csdNumber: null, bbbeeLevel: null, bbbeeExpiryDate: null,
    } as any)
    vi.mocked(prisma.supplier.update).mockResolvedValue({} as any)

    const formData = new FormData()
    formData.set('csdNumber', 'MAAA0100005')
    formData.set('bbbeeLevel', 'LEVEL_3')
    formData.set('bbbeeExpiryDate', '2027-12-31')

    await updateSupplierCompliance('sup-1', formData)

    expect(prisma.supplier.update).toHaveBeenCalledWith({
      where: { id: 'sup-1' },
      data: {
        csdNumber: 'MAAA0100005',
        bbbeeLevel: 'LEVEL_3',
        bbbeeExpiryDate: new Date('2027-12-31'),
      },
    })
  })

  it('sets csdNumber to null when empty string submitted', async () => {
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({
      id: 'user-1', role: 'SUPER_ADMIN', active: true,
    } as any)
    vi.mocked(prisma.supplier.findUnique).mockResolvedValue({
      csdNumber: 'MAAA0100001', bbbeeLevel: null, bbbeeExpiryDate: null,
    } as any)
    vi.mocked(prisma.supplier.update).mockResolvedValue({} as any)

    const formData = new FormData()
    formData.set('csdNumber', '')
    formData.set('bbbeeLevel', '')
    formData.set('bbbeeExpiryDate', '')

    await updateSupplierCompliance('sup-1', formData)

    expect(prisma.supplier.update).toHaveBeenCalledWith({
      where: { id: 'sup-1' },
      data: {
        csdNumber: null,
        bbbeeLevel: null,
        bbbeeExpiryDate: null,
      },
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test -- --reporter=verbose 2>&1 | grep -A5 "compliance-actions"
```

Expected: FAIL — `Cannot find module '../../app/(dashboard)/compliance/actions'`

- [ ] **Step 3: Create the Server Action**

Create `apps/web/app/(dashboard)/compliance/actions.ts`:

```typescript
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { audit } from '@/lib/audit'
import type { BbbeeLevel } from '@prisma/client'

async function requireAdmin() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPER_ADMIN') throw new Error('Unauthorized')
  return profile
}

export async function updateSupplierCompliance(supplierId: string, formData: FormData): Promise<void> {
  const profile = await requireAdmin()

  const csdNumber      = (formData.get('csdNumber')      as string) || null
  const bbbeeLevelRaw  = (formData.get('bbbeeLevel')     as string) || null
  const expiryRaw      = (formData.get('bbbeeExpiryDate') as string) || null

  const bbbeeLevel: BbbeeLevel | null = bbbeeLevelRaw as BbbeeLevel | null
  const bbbeeExpiryDate = expiryRaw ? new Date(expiryRaw) : null

  const before = await prisma.supplier.findUnique({
    where: { id: supplierId },
    select: { csdNumber: true, bbbeeLevel: true, bbbeeExpiryDate: true },
  })

  await prisma.supplier.update({
    where: { id: supplierId },
    data: { csdNumber, bbbeeLevel, bbbeeExpiryDate },
  })

  await audit({
    action: 'UPDATE',
    entityType: 'Supplier',
    entityId: supplierId,
    userId: profile.id,
    before,
    after: { csdNumber, bbbeeLevel, bbbeeExpiryDate },
  })

  revalidatePath('/compliance')
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test -- --reporter=verbose 2>&1 | grep -A10 "compliance-actions"
```

Expected: 3 tests pass.

- [ ] **Step 5: Create the compliance page**

Create `apps/web/app/(dashboard)/compliance/page.tsx`:

```typescript
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getPppfaPoints } from '@/lib/pppfa'
import { updateSupplierCompliance } from './actions'
import type { BbbeeLevel } from '@prisma/client'

const COMPLIANT_LEVELS: BbbeeLevel[] = ['LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4', 'EME', 'QSE']

const BBBEE_BADGE: Record<string, { label: string; bg: string; color: string }> = {
  LEVEL_1:       { label: 'Level 1',        bg: '#f0fdf4', color: '#15803d' },
  LEVEL_2:       { label: 'Level 2',        bg: '#f0fdf4', color: '#16a34a' },
  LEVEL_3:       { label: 'Level 3',        bg: '#fffbeb', color: '#d97706' },
  LEVEL_4:       { label: 'Level 4',        bg: '#fffbeb', color: '#b45309' },
  LEVEL_5:       { label: 'Level 5',        bg: '#fef2f2', color: '#dc2626' },
  LEVEL_6:       { label: 'Level 6',        bg: '#fef2f2', color: '#b91c1c' },
  LEVEL_7:       { label: 'Level 7',        bg: '#fef2f2', color: '#991b1b' },
  LEVEL_8:       { label: 'Level 8',        bg: '#fef2f2', color: '#7f1d1d' },
  EME:           { label: 'EME',            bg: '#eff6ff', color: '#1d4ed8' },
  QSE:           { label: 'QSE',            bg: '#eff6ff', color: '#1e40af' },
  NON_COMPLIANT: { label: 'Non-Compliant',  bg: '#fef2f2', color: '#dc2626' },
}

const BBBEE_LEVELS: BbbeeLevel[] = [
  'LEVEL_1','LEVEL_2','LEVEL_3','LEVEL_4','LEVEL_5',
  'LEVEL_6','LEVEL_7','LEVEL_8','EME','QSE','NON_COMPLIANT',
]

export default async function CompliancePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || !['SUPER_ADMIN', 'NATIONAL_TREASURY_OBSERVER'].includes(profile.role)) {
    redirect('/dashboard')
  }
  const isAdmin = profile.role === 'SUPER_ADMIN'

  const suppliers = await prisma.supplier.findMany({
    where: { active: true },
    orderBy: { supplierCode: 'asc' },
  })

  const compliantCount = suppliers.filter(s => s.bbbeeLevel && COMPLIANT_LEVELS.includes(s.bbbeeLevel)).length
  const csdCount = suppliers.filter(s => s.csdNumber !== null).length
  const totalPoints = suppliers.reduce((sum, s) => sum + getPppfaPoints(s.bbbeeLevel), 0)
  const avgPoints = suppliers.length > 0 ? (totalPoints / suppliers.length).toFixed(1) : '0.0'
  const total = suppliers.length

  const now = new Date()

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>
          Supplier Compliance
        </h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
          B-BBEE levels · CSD registration · PPPFA preference points — RT75-2025
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-3 gap-3">
        <KpiCard
          label="B-BBEE Compliant"
          value={`${compliantCount} / ${total}`}
          sub="Level ≤4, EME or QSE"
          accent="#22c55e"
        />
        <KpiCard
          label="CSD Registered"
          value={`${csdCount} / ${total}`}
          sub="Central Supplier Database"
          accent="#3b82f6"
        />
        <KpiCard
          label="Avg PPPFA Points"
          value={avgPoints}
          sub="Portfolio preference score"
          accent="#8b5cf6"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <div className="px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
          <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>
            RT75-2025 Suppliers — {total} awarded bidders
          </h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
              {['Supplier', 'CSD Number', 'B-BBEE Level', 'PPPFA Pts', 'Expiry', isAdmin ? 'Actions' : null]
                .filter(Boolean)
                .map(h => (
                  <th key={h} className="text-left px-5 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{h}</th>
                ))}
            </tr>
          </thead>
          <tbody>
            {suppliers.map((supplier, i) => {
              const badge = supplier.bbbeeLevel ? BBBEE_BADGE[supplier.bbbeeLevel] : null
              const points = getPppfaPoints(supplier.bbbeeLevel)
              const expiryDate = supplier.bbbeeExpiryDate
              const daysToExpiry = expiryDate
                ? Math.ceil((expiryDate.getTime() - now.getTime()) / 86400000)
                : null
              const expiryWarning = daysToExpiry !== null && daysToExpiry <= 60

              return (
                <tr key={supplier.id} style={{ borderBottom: i < suppliers.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                  {/* Supplier */}
                  <td className="px-5 py-3">
                    <p className="text-xs font-semibold" style={{ color: '#1e293b' }}>{supplier.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-mono" style={{ color: '#94a3b8' }}>{supplier.supplierCode}</span>
                      {supplier.saLocalManufacturer && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: '#f0fdf4', color: '#15803d' }}>SA MFR</span>
                      )}
                    </div>
                  </td>

                  {/* CSD Number */}
                  <td className="px-5 py-3">
                    <span className="text-xs font-mono" style={{ color: supplier.csdNumber ? '#1e293b' : '#cbd5e1' }}>
                      {supplier.csdNumber ?? '—'}
                    </span>
                  </td>

                  {/* B-BBEE Level */}
                  <td className="px-5 py-3">
                    {badge ? (
                      <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold" style={{ background: badge.bg, color: badge.color }}>
                        {badge.label}
                      </span>
                    ) : (
                      <span className="text-xs" style={{ color: '#cbd5e1' }}>—</span>
                    )}
                  </td>

                  {/* PPPFA Points */}
                  <td className="px-5 py-3">
                    <span className="text-xs font-mono font-bold" style={{ color: points > 0 ? '#1e293b' : '#cbd5e1' }}>
                      {supplier.bbbeeLevel ? points : '—'}
                    </span>
                  </td>

                  {/* Expiry */}
                  <td className="px-5 py-3">
                    {expiryDate ? (
                      <span className="text-xs" style={{ color: expiryWarning ? '#ef4444' : '#64748b' }}>
                        {expiryDate.toLocaleDateString('en-ZA')}
                        {expiryWarning && daysToExpiry !== null && (
                          <span className="ml-1 text-[10px] font-bold">
                            {daysToExpiry <= 0 ? '(expired)' : `(${daysToExpiry}d)`}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-xs" style={{ color: '#cbd5e1' }}>—</span>
                    )}
                  </td>

                  {/* Edit (SUPER_ADMIN only) */}
                  {isAdmin && (
                    <td className="px-5 py-3">
                      <details className="relative">
                        <summary
                          className="cursor-pointer text-[10px] font-semibold px-2 py-1 rounded list-none"
                          style={{ background: '#f1f5f9', color: '#475569' }}
                        >
                          Edit
                        </summary>
                        <form
                          action={updateSupplierCompliance.bind(null, supplier.id)}
                          className="mt-2 p-3 rounded-lg space-y-2"
                          style={{ background: '#f8fafc', border: '1px solid #e2e8f0', minWidth: '260px' }}
                        >
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: '#64748b' }}>CSD Number</label>
                            <input
                              name="csdNumber"
                              defaultValue={supplier.csdNumber ?? ''}
                              placeholder="MAAA0100001"
                              pattern="MAAA[0-9]{7}"
                              className="w-full px-2 py-1.5 text-xs rounded border font-mono"
                              style={{ border: '1px solid #e2e8f0', color: '#1e293b' }}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: '#64748b' }}>B-BBEE Level</label>
                            <select
                              name="bbbeeLevel"
                              defaultValue={supplier.bbbeeLevel ?? ''}
                              className="w-full px-2 py-1.5 text-xs rounded border"
                              style={{ border: '1px solid #e2e8f0', color: '#1e293b' }}
                            >
                              <option value="">— not set —</option>
                              {BBBEE_LEVELS.map(level => (
                                <option key={level} value={level}>{BBBEE_BADGE[level]?.label ?? level}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: '#64748b' }}>Expiry Date</label>
                            <input
                              type="date"
                              name="bbbeeExpiryDate"
                              defaultValue={supplier.bbbeeExpiryDate ? supplier.bbbeeExpiryDate.toISOString().split('T')[0] : ''}
                              className="w-full px-2 py-1.5 text-xs rounded border"
                              style={{ border: '1px solid #e2e8f0', color: '#1e293b' }}
                            />
                          </div>
                          <button
                            type="submit"
                            className="w-full py-1.5 text-xs font-semibold text-white rounded"
                            style={{ background: '#1e6e25' }}
                          >
                            Save
                          </button>
                        </form>
                      </details>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
  return (
    <div className="bg-white rounded-xl p-4 relative overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
      <div className="absolute top-0 left-0 w-1 h-full rounded-l-xl" style={{ background: accent }} />
      <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{label}</p>
      <p className="text-2xl font-bold mt-1" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{value}</p>
      <p className="text-[10px] mt-0.5" style={{ color: '#94a3b8' }}>{sub}</p>
    </div>
  )
}
```

- [ ] **Step 6: Run all tests**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test 2>&1 | tail -8
```

Expected: all tests pass (77 passing — 74 + 3 new compliance-actions tests).

- [ ] **Step 7: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
git add \
  "apps/web/app/(dashboard)/compliance/page.tsx" \
  "apps/web/app/(dashboard)/compliance/actions.ts" \
  "apps/web/lib/__tests__/compliance-actions.test.ts"
git commit -m "feat: supplier compliance page — B-BBEE, CSD, PPPFA table"
```

---

## Task 4: Audit Log Page

**Files:**
- Create: `apps/web/app/(dashboard)/audit/page.tsx`

**Context:** SUPER_ADMIN-only view of the immutable AuditLog table. Filtered by `AuditAction` via URL param. Paginated 50 rows at a time. Row expansion via native `<details>` to show before/after JSON.

- [ ] **Step 1: Create the audit log page**

Create `apps/web/app/(dashboard)/audit/page.tsx`:

```typescript
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import type { AuditAction } from '@prisma/client'

const PAGE_SIZE = 50

const ALL_ACTIONS: AuditAction[] = [
  'CREATE','UPDATE','DELETE','APPROVE','REJECT',
  'DISPATCH','DELIVER','ALLOCATE','RESOLVE',
  'LOGIN','LOGOUT','EXPORT','IMPORT',
]

const ACTION_BADGE: Record<AuditAction, { bg: string; color: string }> = {
  CREATE:   { bg: '#eff6ff', color: '#1d4ed8' },
  UPDATE:   { bg: '#f5f3ff', color: '#7c3aed' },
  DELETE:   { bg: '#fef2f2', color: '#dc2626' },
  APPROVE:  { bg: '#f0fdf4', color: '#15803d' },
  REJECT:   { bg: '#fef2f2', color: '#dc2626' },
  DISPATCH: { bg: '#fff7ed', color: '#c2410c' },
  DELIVER:  { bg: '#fff7ed', color: '#ea580c' },
  ALLOCATE: { bg: '#ecfeff', color: '#0e7490' },
  RESOLVE:  { bg: '#f0fdf4', color: '#16a34a' },
  LOGIN:    { bg: '#f8fafc', color: '#64748b' },
  LOGOUT:   { bg: '#f8fafc', color: '#94a3b8' },
  EXPORT:   { bg: '#fdf4ff', color: '#a21caf' },
  IMPORT:   { bg: '#fdf4ff', color: '#86198f' },
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: { action?: string; page?: string }
}) {
  await requireAdmin()

  const actionFilter = searchParams.action as AuditAction | undefined
  const page = Math.max(1, parseInt(searchParams.page ?? '1', 10))

  const where = actionFilter ? { action: actionFilter } : {}

  const [entries, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function buildUrl(params: { action?: string; page?: number }) {
    const p = new URLSearchParams()
    if (params.action) p.set('action', params.action)
    if (params.page && params.page > 1) p.set('page', String(params.page))
    const qs = p.toString()
    return `/audit${qs ? '?' + qs : ''}`
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Audit Log</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
          Immutable PFMA audit trail · {total.toLocaleString()} total entries
        </p>
      </div>

      {/* Filter bar */}
      <form method="GET" className="flex items-center gap-3">
        <label className="text-xs font-semibold" style={{ color: '#475569' }}>Filter by action:</label>
        <select
          name="action"
          defaultValue={actionFilter ?? ''}
          onChange={undefined}
          className="text-xs px-3 py-1.5 rounded-lg"
          style={{ border: '1px solid #e2e8f0', color: '#1e293b', background: '#fff' }}
        >
          <option value="">All actions</option>
          {ALL_ACTIONS.map(a => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <button
          type="submit"
          className="text-xs font-semibold px-3 py-1.5 rounded-lg"
          style={{ background: '#1e6e25', color: '#fff' }}
        >
          Filter
        </button>
        {actionFilter && (
          <a href="/audit" className="text-xs" style={{ color: '#64748b' }}>Clear</a>
        )}
      </form>

      {/* Table */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        {entries.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm" style={{ color: '#94a3b8' }}>No audit entries found.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
                {['Timestamp', 'Action', 'Entity', 'User', 'Notes'].map(h => (
                  <th key={h} className="text-left px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, i) => {
                const badge = ACTION_BADGE[entry.action]
                const hasDetail = entry.before !== null || entry.after !== null
                const entityLabel = `${entry.entityType} · ${entry.entityId.slice(0, 16)}${entry.entityId.length > 16 ? '…' : ''}`
                const notes = entry.notes
                  ? entry.notes.length > 60 ? entry.notes.slice(0, 60) + '…' : entry.notes
                  : null

                return (
                  <tr key={entry.id} style={{ borderBottom: i < entries.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                    <td className="px-4 py-2.5">
                      <span className="text-[11px] font-mono" style={{ color: '#475569' }}>
                        {entry.createdAt.toLocaleString('en-ZA')}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold"
                        style={{ background: badge.bg, color: badge.color }}
                      >
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs font-mono" style={{ color: '#1e293b' }}>{entityLabel}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs" style={{ color: '#64748b' }}>
                        {entry.userEmail ?? 'System'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {hasDetail ? (
                        <details>
                          <summary className="cursor-pointer text-xs list-none" style={{ color: '#3b82f6' }}>
                            {notes ?? 'View detail →'}
                          </summary>
                          <pre
                            className="mt-2 p-3 rounded text-[10px] overflow-auto max-h-48"
                            style={{ background: '#f8fafc', border: '1px solid #e2e8f0', color: '#334155' }}
                          >
                            {JSON.stringify({ before: entry.before, after: entry.after }, null, 2)}
                          </pre>
                        </details>
                      ) : (
                        <span className="text-xs" style={{ color: notes ? '#475569' : '#cbd5e1' }}>
                          {notes ?? '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {/* Pagination footer */}
        <div
          className="px-5 py-3 flex items-center justify-between"
          style={{ borderTop: '1px solid #f1f5f9', background: '#f8fafc' }}
        >
          <span className="text-[11px]" style={{ color: '#94a3b8' }}>
            Page {page} of {totalPages} · {total.toLocaleString()} total entries
          </span>
          <div className="flex items-center gap-2">
            {page > 1 && (
              <a
                href={buildUrl({ action: actionFilter, page: page - 1 })}
                className="text-xs font-medium px-3 py-1 rounded"
                style={{ border: '1px solid #e2e8f0', color: '#475569', background: '#fff' }}
              >
                ← Previous
              </a>
            )}
            {page < totalPages && (
              <a
                href={buildUrl({ action: actionFilter, page: page + 1 })}
                className="text-xs font-medium px-3 py-1 rounded"
                style={{ border: '1px solid #e2e8f0', color: '#475569', background: '#fff' }}
              >
                Next →
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Run all tests to confirm nothing broke**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test 2>&1 | tail -8
```

Expected: 77 tests pass (no new tests for this page — it's a pure render component with no logic to unit-test; the pagination and filter logic lives in URL params and Prisma queries).

- [ ] **Step 3: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
git add "apps/web/app/(dashboard)/audit/page.tsx"
git commit -m "feat: audit log page — paginated AuditLog with action filter"
```

---

## Task 5: Control Tower Compliance Strip

**Files:**
- Modify: `apps/web/app/(dashboard)/dashboard/page.tsx`

**Context:** Add three new Prisma queries to the existing `Promise.all` and render a compliance KPI strip. The strip sits between the existing 5-card KPI row and the demand windows section. Uses the existing `CompactKpi` component (already defined at the bottom of the file).

- [ ] **Step 1: Add 3 compliance queries to the Promise.all**

Read `apps/web/app/(dashboard)/dashboard/page.tsx`. The `Promise.all` block starts at line ~27 and ends at line ~82. Add three new queries at the **end** of the array, immediately before the closing `])`):

```typescript
    // ── Compliance strip ──────────────────────────────────────────────────
    prisma.supplier.count({
      where: {
        active: true,
        bbbeeLevel: { in: ['LEVEL_1','LEVEL_2','LEVEL_3','LEVEL_4','EME','QSE'] },
      },
    }),
    prisma.supplier.count({
      where: { active: true, csdNumber: { not: null } },
    }),
    prisma.auditLog.count({
      where: { createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
    }),
```

- [ ] **Step 2: Destructure the three new values**

The `Promise.all` result is destructured into named variables. Extend the destructuring to include:

```typescript
  const [
    totalFacilities,
    totalStock,
    orderCounts,
    deliveryCounts,
    recentOrders,
    stockAlerts,
    activeFunds,
    stockByProduct,
    products,
    recentConsumptionLogs,
    facilityStockLevels,
    openDemandWindowCount,
    openDemandWindows,
    openStockoutAlerts,
    bbbeeCompliantCount,    // ← new
    csdRegisteredCount,     // ← new
    auditEventsToday,       // ← new
  ] = await Promise.all([...])
```

- [ ] **Step 3: Add the compliance strip to the render**

In the JSX, locate this comment/section (around line 232):

```tsx
      {/* Demand Windows KPI strip */}
```

Add the compliance strip **immediately before** it:

```tsx
      {/* Compliance summary strip */}
      <div className="grid grid-cols-3 gap-3">
        <a href="/compliance" className="block">
          <CompactKpi
            label="B-BBEE Compliant"
            value={`${bbbeeCompliantCount} / 25`}
            sub="Level ≤4, EME or QSE"
            accent="#22c55e"
          />
        </a>
        <a href="/compliance" className="block">
          <CompactKpi
            label="CSD Registered"
            value={`${csdRegisteredCount} / 25`}
            sub="Central Supplier Database"
            accent="#3b82f6"
          />
        </a>
        <a href="/audit" className="block">
          <CompactKpi
            label="Audit Events"
            value={auditEventsToday.toString()}
            sub="last 24 hours"
            accent="#8b5cf6"
          />
        </a>
      </div>
```

- [ ] **Step 4: Run all tests**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test 2>&1 | tail -8
```

Expected: 77 tests pass.

- [ ] **Step 5: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
git add "apps/web/app/(dashboard)/dashboard/page.tsx"
git commit -m "feat: compliance summary strip on Control Tower dashboard"
```

---

## Task 6: Final Sprint Validation

**Files:** None — validation only.

- [ ] **Step 1: Full test suite**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
pnpm test 2>&1 | tail -10
```

Expected: **77 tests passing, 0 failing** across 9 test files.

- [ ] **Step 2: Prisma schema validate**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy" \
DIRECT_URL="postgresql://dummy:dummy@localhost:5432/dummy" \
pnpm --filter @nhscp/database exec prisma validate 2>&1 | tail -3
```

Expected: `The schema at prisma/schema.prisma is valid 🚀`

- [ ] **Step 3: Verify git log**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
git log --oneline -6 2>&1
```

Expected 5 new commits on top of `aee95bc`:
```
<sha> feat: compliance summary strip on Control Tower dashboard
<sha> feat: audit log page — paginated AuditLog with action filter
<sha> feat: supplier compliance page — B-BBEE, CSD, PPPFA table
<sha> feat: role-aware nav — Compliance and Audit Log items
<sha> feat: PPPFA 2022 points utility — getPppfaPoints()
468323a docs: Sprint 8 compliance UI spec
aee95bc feat: add CSD numbers, B-BBEE levels, INN names to seed data
```

- [ ] **Step 4: Final commit (if any loose files)**

If git status shows any unstaged changes, add and commit them:

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
git add -p  # review and stage anything remaining
git commit -m "chore: Sprint 8 cleanup"
```

If nothing is unstaged, skip this step.
