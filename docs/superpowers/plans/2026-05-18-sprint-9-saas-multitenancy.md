# Sprint 9: SaaS Multi-Tenancy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable cookie-based programme context so every authenticated user sees only their programme's data; SUPER_ADMIN can switch between all programmes; second real programme (NACOSA ARV) is seeded to validate isolation end-to-end.

**Architecture:** Middleware reads `nhscp-prog` cookie, validates access, and injects `X-Programme-Id` request header. Server Components and Server Actions call `getProgrammeId()` from `lib/programme.ts` instead of the hardcoded string. No route restructure required. No schema changes required — all models exist from Sprint 2.

**Tech Stack:** Next.js 14 App Router · Server Components · Server Actions · Prisma 6 · `next/headers` · httpOnly cookie · `@supabase/supabase-js` admin client for middleware DB checks

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `apps/web/lib/programme.ts` | Replace | Header-based context; `getProgrammeId()` + `getProgramme()` |
| `apps/web/lib/__tests__/programme.test.ts` | Create | Unit tests for getProgrammeId() |
| `apps/web/middleware.ts` | Extend | Programme cookie → X-Programme-Id header injection |
| `apps/web/app/(auth)/select-programme/page.tsx` | Create | Programme picker UI (zero-JS card forms) |
| `apps/web/app/(auth)/select-programme/actions.ts` | Create | `selectProgramme` Server Action sets cookie + redirect |
| `apps/web/app/(auth)/select-programme/__tests__/actions.test.ts` | Create | Picker action tests |
| `apps/web/components/DashboardNav.tsx` | Extend | Dynamic programme chip with optional ⇄ switcher |
| `apps/web/app/(dashboard)/layout.tsx` | Extend | Fetch active programme + canSwitch, pass as props |
| `apps/web/app/(dashboard)/programmes/page.tsx` | Create | SUPER_ADMIN programme list table |
| `apps/web/app/(dashboard)/programmes/new/page.tsx` | Create | Create programme form |
| `apps/web/app/(dashboard)/programmes/new/actions.ts` | Create | `createProgramme` Server Action |
| `apps/web/app/(dashboard)/programmes/new/__tests__/actions.test.ts` | Create | Create action tests |
| `apps/web/app/(dashboard)/programmes/[id]/page.tsx` | Extend | Add Users section (list + add + remove) |
| `apps/web/app/(dashboard)/programmes/[id]/actions.ts` | Create | `addUserToProgramme` + `removeUserFromProgramme` |
| `apps/web/app/(dashboard)/programmes/[id]/__tests__/actions.test.ts` | Create | User assignment action tests |
| `apps/web/app/(supplier)/supplier/page.tsx` | Edit | `getProgrammeId()` replaces hardcoded ID |
| `apps/web/app/(supplier)/supplier/actions.ts` | Edit | `getProgrammeId()` replaces hardcoded ID |
| `apps/web/app/(supplier)/supplier/declare/page.tsx` | Edit | `getProgrammeId()` replaces hardcoded ID |
| `apps/web/app/(dashboard)/orders/actions.ts` | Edit | `getProgrammeId()` replaces hardcoded ID |
| `apps/web/app/(dashboard)/funds/actions.ts` | Edit | `getProgrammeId()` replaces hardcoded ID |
| `packages/database/prisma/seed.ts` | Extend | NACOSA ARV programme + products + users |
| `docs/test-accounts.md` | Create | Manual Supabase auth credentials documentation |

---

## Task 1: Programme Context Layer

**Files:**
- Replace: `apps/web/lib/programme.ts`
- Create: `apps/web/lib/__tests__/programme.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `apps/web/lib/__tests__/programme.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock next/headers BEFORE importing the module under test
vi.mock('next/headers', () => ({
  headers: vi.fn(),
}))

describe('getProgrammeId', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the programme ID when X-Programme-Id header is present', async () => {
    const { headers } = await import('next/headers')
    vi.mocked(headers).mockReturnValue({
      get: (name: string) => (name === 'X-Programme-Id' ? 'prog_rt75_2025' : null),
    } as ReturnType<typeof headers>)

    // Re-import to pick up fresh mock state
    const { getProgrammeId } = await import('../programme')
    expect(getProgrammeId()).toBe('prog_rt75_2025')
  })

  it('throws when X-Programme-Id header is missing', async () => {
    const { headers } = await import('next/headers')
    vi.mocked(headers).mockReturnValue({
      get: (_name: string) => null,
    } as ReturnType<typeof headers>)

    const { getProgrammeId } = await import('../programme')
    expect(() => getProgrammeId()).toThrow('X-Programme-Id header missing')
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run lib/__tests__/programme.test.ts 2>&1 | tail -20
```

Expected: FAIL (module not yet updated).

- [ ] **Step 3: Replace lib/programme.ts**

Replace the entire file `apps/web/lib/programme.ts`:

```ts
/**
 * Programme context — reads active programme from request header injected by middleware.
 * Import only in Server Components and Server Actions.
 */
import { cache } from 'react'
import { headers } from 'next/headers'
import { prisma } from '@/lib/prisma'
import type { Programme } from '@prisma/client'

// ─── New header-based API ────────────────────────────────────────────────────

/**
 * Read the active programmeId from the X-Programme-Id request header.
 * Call only from Server Components and Server Actions (after middleware runs).
 * Throws if the header is missing — should never happen post-middleware.
 */
export function getProgrammeId(): string {
  const id = headers().get('X-Programme-Id')
  if (!id) throw new Error('X-Programme-Id header missing — middleware did not run')
  return id
}

/**
 * Return full Programme record for display (name, shortName, contractRef).
 * Cached per-request via React cache() — safe to call multiple times.
 */
export const getProgramme = cache(async (): Promise<Programme> => {
  const id = getProgrammeId()
  return prisma.programme.findUniqueOrThrow({ where: { id } })
})

// ─── Deprecated compat shim ──────────────────────────────────────────────────

/** @deprecated Use getProgrammeId() instead. Will be removed in Sprint 10. */
export interface ProgrammeContext {
  programmeId: string
  programmeName: string
  programmeShortName: string | null
}

/**
 * @deprecated Use getProgrammeId() + getProgramme() instead.
 * Kept for backward compatibility — callers still use old DB-query pattern.
 * Will be removed in Sprint 10.
 */
export async function getProgrammeContext(): Promise<ProgrammeContext> {
  const programme = await getProgramme()
  return {
    programmeId: programme.id,
    programmeName: programme.name,
    programmeShortName: programme.shortName,
  }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run lib/__tests__/programme.test.ts 2>&1 | tail -20
```

Expected: 2 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add apps/web/lib/programme.ts apps/web/lib/__tests__/programme.test.ts
git commit -m "$(cat <<'EOF'
feat: header-based getProgrammeId() + getProgramme() in lib/programme.ts

Replaces the per-request DB query pattern with a header read from X-Programme-Id,
injected by middleware. Keeps deprecated getProgrammeContext() compat shim.
EOF
)"
```

---

## Task 2: Middleware Programme Injection

**Files:**
- Modify: `apps/web/middleware.ts`

- [ ] **Step 1: Read the current middleware**

```bash
cat "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/middleware.ts"
```

Expected: the existing auth-only middleware shown in the task context.

- [ ] **Step 2: Replace middleware.ts with extended version**

Replace the entire file `apps/web/middleware.ts`:

```ts
import { createServerClient } from '@supabase/ssr'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

// Routes that skip programme injection entirely
const PROGRAMME_SKIP_PREFIXES = [
  '/select-programme',
  '/login',
  '/register',
  '/api/',
  '/order/',
  '/pod/',
]

function shouldSkipProgramme(pathname: string): boolean {
  return PROGRAMME_SKIP_PREFIXES.some(p => pathname.startsWith(p))
}

// Lightweight Supabase admin client — bypasses RLS for middleware DB checks
function adminClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        )
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options as Parameters<typeof supabaseResponse.cookies.set>[2])
        )
      },
    },
  })

  // Refresh session
  const getUserWithTimeout = () => Promise.race([
    supabase.auth.getUser(),
    new Promise<{ data: { user: null } }>((resolve) =>
      setTimeout(() => resolve({ data: { user: null } }), 3000)
    ),
  ])
  const { data: { user } } = await getUserWithTimeout()

  const pathname = request.nextUrl.pathname
  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/register')
  const isRootRoute = pathname === '/'
  const isPublicRoute = pathname.startsWith('/api/') ||
                        pathname.startsWith('/order/') ||
                        pathname.startsWith('/pod/')

  // ── Existing auth gates ─────────────────────────────────────────────────────
  if (!user && !isAuthRoute && !isPublicRoute) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/login'
    return NextResponse.redirect(redirectUrl)
  }

  if (user && (isAuthRoute || isRootRoute)) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/dashboard'
    return NextResponse.redirect(redirectUrl)
  }

  // ── Programme context injection ─────────────────────────────────────────────
  if (user && !shouldSkipProgramme(pathname)) {
    const admin = adminClient()
    const progCookie = request.cookies.get('nhscp-prog')?.value

    if (!progCookie) {
      // Fetch role and accessible programme IDs in parallel
      const [profileRes, accessRes] = await Promise.all([
        admin
          .from('UserProfile')
          .select('role')
          .eq('id', user.id)
          .single(),
        admin
          .from('UserProgrammeAccess')
          .select('programmeId')
          .eq('userId', user.id),
      ])

      const isSuperAdmin = profileRes.data?.role === 'SUPER_ADMIN'
      const programmes: { programmeId: string }[] = accessRes.data ?? []

      if (isSuperAdmin || programmes.length !== 1) {
        // Multi-programme user or SUPER_ADMIN — must choose
        const redirectUrl = request.nextUrl.clone()
        redirectUrl.pathname = '/select-programme'
        const redirectResponse = NextResponse.redirect(redirectUrl)
        // Copy auth cookies to redirect response
        supabaseResponse.cookies.getAll().forEach(c =>
          redirectResponse.cookies.set(c.name, c.value)
        )
        return redirectResponse
      }

      // Auto-inject for single-programme users — set cookie + header
      const programmeId = programmes[0].programmeId
      const response = NextResponse.next({ request })
      // Copy auth cookies
      supabaseResponse.cookies.getAll().forEach(c =>
        response.cookies.set(c.name, c.value)
      )
      response.cookies.set('nhscp-prog', programmeId, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30, // 30 days
      })
      response.headers.set('X-Programme-Id', programmeId)
      return response
    }

    // Cookie present — validate
    const { data: profile } = await admin
      .from('UserProfile')
      .select('role')
      .eq('id', user.id)
      .single()

    const isSuperAdmin = profile?.role === 'SUPER_ADMIN'

    if (isSuperAdmin) {
      // Trust cookie without DB access check
      supabaseResponse.headers.set('X-Programme-Id', progCookie)
      return supabaseResponse
    }

    // Non-admin: verify access still exists
    const { count } = await admin
      .from('UserProgrammeAccess')
      .select('*', { count: 'exact', head: true })
      .eq('userId', user.id)
      .eq('programmeId', progCookie)

    if (!count || count === 0) {
      // Stale/deleted access — clear cookie + redirect
      const redirectUrl = request.nextUrl.clone()
      redirectUrl.pathname = '/select-programme'
      const redirectResponse = NextResponse.redirect(redirectUrl)
      supabaseResponse.cookies.getAll().forEach(c =>
        redirectResponse.cookies.set(c.name, c.value)
      )
      redirectResponse.cookies.delete('nhscp-prog')
      return redirectResponse
    }

    // Valid — inject header
    supabaseResponse.headers.set('X-Programme-Id', progCookie)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
```

- [ ] **Step 3: Add SUPABASE_SERVICE_ROLE_KEY to .env.local documentation**

Check that `SUPABASE_SERVICE_ROLE_KEY` is present in `.env.local`:

```bash
grep -q "SUPABASE_SERVICE_ROLE_KEY" "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/.env.local" && echo "KEY EXISTS" || echo "KEY MISSING — must add to .env.local"
```

If missing, the implementer must add it from the Supabase dashboard: Settings → API → service_role key.

- [ ] **Step 4: TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep "middleware" | head -10
```

Expected: no errors in middleware.ts.

- [ ] **Step 5: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add apps/web/middleware.ts
git commit -m "$(cat <<'EOF'
feat: middleware programme cookie injection + X-Programme-Id header

Single-programme users auto-get cookie set. Multi-programme and SUPER_ADMIN
redirect to /select-programme. Non-admin cookies validated against
UserProgrammeAccess on each request.
EOF
)"
```

---

## Task 3: Programme Picker

**Files:**
- Create: `apps/web/app/(auth)/select-programme/page.tsx`
- Create: `apps/web/app/(auth)/select-programme/actions.ts`
- Create: `apps/web/app/(auth)/select-programme/__tests__/actions.test.ts`

- [ ] **Step 1: Write failing tests**

Create `apps/web/app/(auth)/select-programme/__tests__/actions.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userProgrammeAccess: {
      count: vi.fn(),
    },
    userProfile: {
      findUnique: vi.fn(),
    },
  },
}))

describe('selectProgramme', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('sets nhscp-prog cookie and redirects to /dashboard', async () => {
    const { cookies } = await import('next/headers')
    const { redirect } = await import('next/navigation')
    const { createClient } = await import('@/lib/supabase/server')
    const { prisma } = await import('@/lib/prisma')

    const mockSet = vi.fn()
    vi.mocked(cookies).mockReturnValue({ set: mockSet } as ReturnType<typeof cookies>)
    vi.mocked(createClient).mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }) },
    } as ReturnType<typeof createClient>)
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({ role: 'FACILITY_CLERK' } as never)
    vi.mocked(prisma.userProgrammeAccess.count).mockResolvedValue(1)

    const { selectProgramme } = await import('../actions')
    await selectProgramme('prog_rt75_2025')

    expect(mockSet).toHaveBeenCalledWith('nhscp-prog', 'prog_rt75_2025', expect.objectContaining({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    }))
    expect(redirect).toHaveBeenCalledWith('/dashboard')
  })

  it('redirects to /login when unauthenticated', async () => {
    const { createClient } = await import('@/lib/supabase/server')
    const { redirect } = await import('next/navigation')

    vi.mocked(createClient).mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as ReturnType<typeof createClient>)

    const { selectProgramme } = await import('../actions')
    await selectProgramme('prog_rt75_2025')

    expect(redirect).toHaveBeenCalledWith('/login')
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run "app/\\(auth\\)/select-programme/__tests__/actions.test.ts" 2>&1 | tail -15
```

Expected: FAIL (module not found).

- [ ] **Step 3: Create the Server Action**

Create `apps/web/app/(auth)/select-programme/actions.ts`:

```ts
'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

const COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export async function selectProgramme(programmeId: string): Promise<void> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Validate access: SUPER_ADMIN can select any programme; others need an access row
  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
    select: { role: true },
  })

  if (profile?.role !== 'SUPER_ADMIN') {
    const count = await prisma.userProgrammeAccess.count({
      where: { userId: user.id, programmeId },
    })
    if (count === 0) {
      redirect('/select-programme')
    }
  }

  cookies().set('nhscp-prog', programmeId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  })

  redirect('/dashboard')
}
```

- [ ] **Step 4: Create the Programme Picker page**

Create `apps/web/app/(auth)/select-programme/page.tsx`:

```tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { selectProgramme } from './actions'

// Inline sector SVG icons
function SectorIcon({ sector }: { sector: string }) {
  switch (sector) {
    case 'HEALTH':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      )
    case 'IT':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      )
    case 'FLEET':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      )
    case 'SECURITY':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )
    case 'CONSTRUCTION':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 20h20M4 20V10l8-6 8 6v10" />
        </svg>
      )
    case 'STATIONERY':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="2" x2="22" y2="6" /><path d="M7.5 20.5 19 9l-4-4L3.5 16.5 2 22z" />
        </svg>
      )
    default:
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
        </svg>
      )
  }
}

const STATUS_PILL: Record<string, { label: string; color: string }> = {
  ACTIVE:    { label: 'Active',    color: '#22c55e' },
  DRAFT:     { label: 'Draft',     color: '#94a3b8' },
  SUSPENDED: { label: 'Suspended', color: '#f59e0b' },
  CLOSED:    { label: 'Closed',    color: '#ef4444' },
}

export default async function SelectProgrammePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
    select: { role: true },
  })

  // SUPER_ADMIN sees all active programmes; others see their assigned ones
  const programmes = profile?.role === 'SUPER_ADMIN'
    ? await prisma.programme.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { contractRef: 'asc' },
      })
    : await prisma.programme.findMany({
        where: {
          userAccess: { some: { userId: user.id } },
          status: 'ACTIVE',
        },
        orderBy: { contractRef: 'asc' },
      })

  return (
    <div style={{ minHeight: '100vh', background: '#0f172a', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
      {/* Header */}
      <div style={{ marginBottom: '40px', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '16px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#1e6e25', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '20px', letterSpacing: '-0.02em' }}>NHSCP Supply Chain</span>
        </div>
        <p style={{ color: '#94a3b8', fontSize: '14px', margin: 0 }}>Select a programme to continue</p>
      </div>

      {/* Cards */}
      {programmes.length === 0 ? (
        <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '40px', textAlign: 'center', maxWidth: '400px' }}>
          <p style={{ color: '#f1f5f9', fontWeight: 600, margin: '0 0 8px' }}>No programmes assigned</p>
          <p style={{ color: '#64748b', fontSize: '13px', margin: 0 }}>Contact your administrator to gain access.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px', width: '100%', maxWidth: '740px' }}>
          {programmes.map((prog) => {
            const status = STATUS_PILL[prog.status] ?? { label: prog.status, color: '#94a3b8' }
            return (
              <form
                key={prog.id}
                action={selectProgramme.bind(null, prog.id)}
                style={{ display: 'contents' }}
              >
                <button
                  type="submit"
                  style={{
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    padding: '20px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'border-color 0.15s, background 0.15s',
                    width: '100%',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.borderColor = '#2a8c31'
                    el.style.background = '#243b2b'
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.borderColor = '#334155'
                    el.style.background = '#1e293b'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ color: '#4ade80', background: '#14532d', borderRadius: '8px', padding: '8px', display: 'flex' }}>
                      <SectorIcon sector={prog.sector} />
                    </div>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center',
                      padding: '2px 8px', borderRadius: '999px',
                      fontSize: '11px', fontWeight: 600,
                      background: `${status.color}20`, color: status.color,
                      border: `1px solid ${status.color}40`,
                    }}>
                      {status.label}
                    </span>
                  </div>

                  <p style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '16px', margin: '0 0 4px', letterSpacing: '-0.01em' }}>
                    {prog.name}
                  </p>

                  <p style={{ color: '#64748b', fontSize: '12px', margin: '0 0 12px', fontFamily: 'monospace' }}>
                    {prog.contractRef}
                  </p>

                  {prog.shortName && (
                    <span style={{
                      display: 'inline-flex', padding: '2px 8px', borderRadius: '4px',
                      fontSize: '11px', fontWeight: 600, letterSpacing: '0.05em',
                      background: '#1e3a5f', color: '#60a5fa',
                    }}>
                      {prog.shortName}
                    </span>
                  )}
                </button>
              </form>
            )
          })}
        </div>
      )}

      {/* Footer */}
      <p style={{ color: '#334155', fontSize: '12px', marginTop: '32px' }}>
        Batho Pele Group · National Health Supply Programmes
      </p>
    </div>
  )
}
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run "app/\\(auth\\)/select-programme/__tests__/actions.test.ts" 2>&1 | tail -15
```

Expected: 2 tests PASS.

- [ ] **Step 6: TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep "select-programme" | head -10
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add "apps/web/app/(auth)/select-programme/"
git commit -m "$(cat <<'EOF'
feat: programme picker at /select-programme

Zero-JS card-form grid. selectProgramme Server Action validates access,
sets nhscp-prog cookie (30d httpOnly), redirects to /dashboard.
SUPER_ADMIN sees all active programmes; others see their assigned ones.
EOF
)"
```

---

## Task 4: Nav Programme Switcher

**Files:**
- Modify: `apps/web/app/(dashboard)/layout.tsx`
- Modify: `apps/web/components/DashboardNav.tsx`

- [ ] **Step 1: Update layout.tsx to fetch active programme and canSwitch**

Replace the entire `apps/web/app/(dashboard)/layout.tsx` with:

```tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getProgramme } from '@/lib/programme'
import DashboardNav from '@/components/DashboardNav'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  let userRole = 'FACILITY_MANAGER'
  let programme: { name: string; shortName: string | null; contractRef: string } = {
    name: 'NHSCP', shortName: null, contractRef: '',
  }
  let canSwitch = false

  try {
    const [profile, activeProgramme] = await Promise.all([
      prisma.userProfile.findUnique({
        where: { id: user.id },
        select: { role: true },
      }),
      getProgramme(),
    ])

    userRole = profile?.role ?? 'FACILITY_MANAGER'
    programme = {
      name: activeProgramme.name,
      shortName: activeProgramme.shortName,
      contractRef: activeProgramme.contractRef,
    }

    if (profile?.role === 'SUPER_ADMIN') {
      // SUPER_ADMIN can always switch
      canSwitch = true
    } else {
      // Other roles: can switch only if they have more than 1 active programme
      const count = await prisma.userProgrammeAccess.count({
        where: { userId: user.id },
      })
      canSwitch = count > 1
    }
  } catch {
    // DB unavailable or header missing — render with defaults
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#f1f5f9' }}>
      <DashboardNav
        userEmail={user.email ?? ''}
        userRole={userRole}
        programme={programme}
        canSwitch={canSwitch}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top context bar */}
        <header className="flex-shrink-0 flex items-center px-6 gap-4" style={{ height: '40px', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: '#22c55e' }} />
            <span className="text-xs font-medium" style={{ color: '#64748b' }}>Live · {programme.shortName ?? programme.name}</span>
          </div>
          <span style={{ color: '#e2e8f0' }}>|</span>
          <span className="text-xs" style={{ color: '#94a3b8' }}>National Health Sector Condom Programme</span>
          <span style={{ color: '#e2e8f0' }}>|</span>
          <span className="text-xs font-mono" style={{ color: '#94a3b8' }}>Contract {programme.contractRef}</span>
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

- [ ] **Step 2: Update DashboardNav.tsx brand block**

In `apps/web/components/DashboardNav.tsx`, make these targeted edits:

**2a. Update the component signature** — change line 64:

Old:
```ts
export default function DashboardNav({ userEmail, userRole }: { userEmail: string; userRole: AppRole }) {
```

New:
```ts
type ProgrammeInfo = { name: string; shortName: string | null; contractRef: string }

export default function DashboardNav({
  userEmail,
  userRole,
  programme,
  canSwitch,
}: {
  userEmail: string
  userRole: AppRole
  programme: ProgrammeInfo
  canSwitch: boolean
}) {
```

**2b. Replace the Brand block** (lines 77–91, the `{/* Brand */}` section):

Old:
```tsx
      {/* Brand */}
      <div className="px-5 py-5" style={{ borderBottom: '1px solid #1e293b' }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: '#1e6e25' }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold leading-none tracking-widest" style={{ color: '#f1f5f9' }}>NHSCP</p>
            <p className="text-[10px] mt-1 tracking-wider font-medium" style={{ color: '#475569' }}>RT75-2025 · PILOT</p>
          </div>
        </div>
      </div>
```

New:
```tsx
      {/* Brand / Programme Switcher */}
      <div className="px-5 py-5" style={{ borderBottom: '1px solid #1e293b' }}>
        {canSwitch ? (
          <a
            href="/select-programme"
            className="flex items-center gap-3 rounded-lg transition-colors group"
            style={{ textDecoration: 'none' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#1e293b' }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
          >
            <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: '#1e6e25' }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-none tracking-widest truncate" style={{ color: '#f1f5f9' }}>NHSCP</p>
              <p className="text-[10px] mt-1 tracking-wider font-medium truncate" style={{ color: '#475569' }}>
                {programme.shortName ?? programme.contractRef}
              </p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
            </svg>
          </a>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: '#1e6e25' }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-none tracking-widest" style={{ color: '#f1f5f9' }}>NHSCP</p>
              <p className="text-[10px] mt-1 tracking-wider font-medium truncate" style={{ color: '#475569' }}>
                {programme.shortName ?? programme.contractRef}
              </p>
            </div>
          </div>
        )}
      </div>
```

- [ ] **Step 3: Add Programmes link to SUPER_ADMIN nav section**

In `apps/web/components/DashboardNav.tsx`, find the NAV_SECTIONS Compliance section and add a Programmes item before it. Add to the existing `NAV_SECTIONS` array — insert a new section for Administration:

Find this section (after the 'Compliance' section, before the closing `]`):

```ts
  {
    label: 'Compliance',
    items: [
      { href: '/compliance', label: 'Compliance', icon: ShieldIcon, roles: ['SUPER_ADMIN', 'NATIONAL_TREASURY_OBSERVER'] },
      { href: '/audit',      label: 'Audit Log',  icon: ListIcon,   roles: ['SUPER_ADMIN'] },
    ],
  },
]
```

Replace with:

```ts
  {
    label: 'Compliance',
    items: [
      { href: '/compliance', label: 'Compliance', icon: ShieldIcon, roles: ['SUPER_ADMIN', 'NATIONAL_TREASURY_OBSERVER'] },
      { href: '/audit',      label: 'Audit Log',  icon: ListIcon,   roles: ['SUPER_ADMIN'] },
    ],
  },
  {
    label: 'Admin',
    items: [
      { href: '/programmes', label: 'Programmes', icon: ProgrammesIcon, roles: ['SUPER_ADMIN'] },
    ],
  },
]
```

Then add the `ProgrammesIcon` function at the bottom of the file (before the closing of the file, after `ListIcon`):

```tsx
function ProgrammesIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <svg className={className} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
}
```

- [ ] **Step 4: TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep -E "DashboardNav|layout" | head -10
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add apps/web/components/DashboardNav.tsx "apps/web/app/(dashboard)/layout.tsx"
git commit -m "$(cat <<'EOF'
feat: dynamic programme chip in nav with ⇄ switcher for multi-programme users

layout.tsx fetches active programme + canSwitch. DashboardNav shows
programme name/ref dynamically; ⇄ icon + Link shown when canSwitch=true.
Programmes admin link added for SUPER_ADMIN.
EOF
)"
```

---

## Task 5: Programme List Page

**Files:**
- Create: `apps/web/app/(dashboard)/programmes/page.tsx`

- [ ] **Step 1: Create the list page**

Create `apps/web/app/(dashboard)/programmes/page.tsx`:

```tsx
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'

const STATUS_BADGE: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVE:    { label: 'Active',    color: '#16a34a', bg: '#f0fdf4' },
  DRAFT:     { label: 'Draft',     color: '#64748b', bg: '#f8fafc' },
  SUSPENDED: { label: 'Suspended', color: '#d97706', bg: '#fffbeb' },
  CLOSED:    { label: 'Closed',    color: '#dc2626', bg: '#fef2f2' },
}

export default async function ProgrammesPage() {
  await requireAdmin()

  const programmes = await prisma.programme.findMany({
    orderBy: { contractRef: 'asc' },
    include: {
      _count: {
        select: { userAccess: true },
      },
    },
  })

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Programmes</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>{programmes.length} programme{programmes.length !== 1 ? 's' : ''}</p>
        </div>
        <Link
          href="/programmes/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
          style={{ background: '#1e6e25', color: '#fff', textDecoration: 'none' }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#166020' }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '#1e6e25' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          New Programme
        </Link>
      </div>

      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Name', 'Contract Ref', 'Sector', 'Status', 'Period', 'Users', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {programmes.map((prog, idx) => {
              const badge = STATUS_BADGE[prog.status] ?? { label: prog.status, color: '#64748b', bg: '#f8fafc' }
              const start = prog.contractStart?.toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) ?? '—'
              const end = prog.contractEnd?.toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) ?? '—'
              return (
                <tr
                  key={prog.id}
                  style={{ borderBottom: idx < programmes.length - 1 ? '1px solid #f1f5f9' : 'none' }}
                >
                  <td className="px-4 py-3 font-semibold" style={{ color: '#0f172a' }}>
                    {prog.name}
                    {prog.shortName && (
                      <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: '#eff6ff', color: '#3b82f6' }}>
                        {prog.shortName}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs" style={{ color: '#475569' }}>{prog.contractRef}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#475569' }}>{prog.sector}</td>
                  <td className="px-4 py-3">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: badge.bg, color: badge.color }}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#475569' }}>{start} → {end}</td>
                  <td className="px-4 py-3 text-xs font-semibold" style={{ color: '#475569' }}>{prog._count.userAccess}</td>
                  <td className="px-4 py-3">
                    <Link href={`/programmes/${prog.id}`} className="text-xs font-semibold" style={{ color: '#2a8c31', textDecoration: 'none' }}>
                      Settings →
                    </Link>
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

- [ ] **Step 2: TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep "programmes/page" | head -10
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add "apps/web/app/(dashboard)/programmes/page.tsx"
git commit -m "$(cat <<'EOF'
feat: SUPER_ADMIN programme list at /programmes

Table shows all programmes with status badges, contract period, user count,
and settings links. New Programme button navigates to /programmes/new.
EOF
)"
```

---

## Task 6: Programme Create

**Files:**
- Create: `apps/web/app/(dashboard)/programmes/new/page.tsx`
- Create: `apps/web/app/(dashboard)/programmes/new/actions.ts`
- Create: `apps/web/app/(dashboard)/programmes/new/__tests__/actions.test.ts`

- [ ] **Step 1: Write failing tests**

Create `apps/web/app/(dashboard)/programmes/new/__tests__/actions.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/auth/requireAdmin', () => ({
  requireAdmin: vi.fn(),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    programme: {
      create: vi.fn(),
    },
  },
}))
vi.mock('@/lib/audit', () => ({
  audit: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}))

describe('createProgramme', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('throws error when called by non-admin', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    vi.mocked(requireAdmin).mockRejectedValue(new Error('Unauthorized'))

    const { createProgramme } = await import('../actions')
    const formData = new FormData()
    formData.set('contractRef', 'TEST-001')
    formData.set('name', 'Test Programme')
    formData.set('sector', 'HEALTH')
    formData.set('status', 'ACTIVE')
    formData.set('contractStart', '2026-01-01')
    formData.set('contractEnd', '2028-12-31')

    await expect(createProgramme(formData)).rejects.toThrow('Unauthorized')
  })

  it('creates programme with correct fields', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')
    const { redirect } = await import('next/navigation')

    vi.mocked(requireAdmin).mockResolvedValue({ id: 'admin-1', role: 'SUPER_ADMIN' } as never)
    vi.mocked(prisma.programme.create).mockResolvedValue({
      id: 'new-prog-1',
      contractRef: 'NACOSA-ARV-2026',
      name: 'NACOSA ARV Supply Chain',
      shortName: 'NACOSA ARV',
      sector: 'HEALTH',
      status: 'ACTIVE',
      contractStart: new Date('2026-01-01'),
      contractEnd: new Date('2028-12-31'),
      country: 'ZA',
      currency: 'ZAR',
    } as never)

    const { createProgramme } = await import('../actions')
    const formData = new FormData()
    formData.set('contractRef', 'NACOSA-ARV-2026')
    formData.set('name', 'NACOSA ARV Supply Chain')
    formData.set('shortName', 'NACOSA ARV')
    formData.set('sector', 'HEALTH')
    formData.set('status', 'ACTIVE')
    formData.set('contractStart', '2026-01-01')
    formData.set('contractEnd', '2028-12-31')

    await createProgramme(formData)

    expect(prisma.programme.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          contractRef: 'NACOSA-ARV-2026',
          name: 'NACOSA ARV Supply Chain',
          sector: 'HEALTH',
          status: 'ACTIVE',
        }),
      })
    )
    expect(redirect).toHaveBeenCalledWith('/programmes')
  })

  it('calls audit() after creating programme', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')
    const { audit } = await import('@/lib/audit')

    vi.mocked(requireAdmin).mockResolvedValue({ id: 'admin-1', role: 'SUPER_ADMIN' } as never)
    vi.mocked(prisma.programme.create).mockResolvedValue({ id: 'new-prog-1' } as never)

    const { createProgramme } = await import('../actions')
    const formData = new FormData()
    formData.set('contractRef', 'TEST-001')
    formData.set('name', 'Test')
    formData.set('sector', 'HEALTH')
    formData.set('status', 'ACTIVE')
    formData.set('contractStart', '2026-01-01')
    formData.set('contractEnd', '2028-12-31')

    try { await createProgramme(formData) } catch { /* redirect throws */ }

    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        entityType: 'Programme',
        entityId: 'new-prog-1',
      })
    )
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run "app/\\(dashboard\\)/programmes/new/__tests__/actions.test.ts" 2>&1 | tail -15
```

Expected: FAIL (module not found).

- [ ] **Step 3: Create the Server Action**

Create `apps/web/app/(dashboard)/programmes/new/actions.ts`:

```ts
'use server'

import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import { audit } from '@/lib/audit'

const VALID_SECTORS = ['HEALTH', 'IT', 'FLEET', 'CONSTRUCTION', 'STATIONERY', 'SECURITY', 'OTHER'] as const
const VALID_STATUSES = ['DRAFT', 'ACTIVE'] as const

type ProgrammeSector = typeof VALID_SECTORS[number]
type ProgrammeStatus = typeof VALID_STATUSES[number]

export async function createProgramme(formData: FormData): Promise<void> {
  const profile = await requireAdmin()

  const contractRef = (formData.get('contractRef') as string | null)?.trim()
  const name = (formData.get('name') as string | null)?.trim()
  const shortName = (formData.get('shortName') as string | null)?.trim() || null
  const sectorRaw = formData.get('sector') as string | null
  const statusRaw = formData.get('status') as string | null
  const contractStartRaw = formData.get('contractStart') as string | null
  const contractEndRaw = formData.get('contractEnd') as string | null
  const country = (formData.get('country') as string | null)?.trim() || 'ZA'
  const currency = (formData.get('currency') as string | null)?.trim() || 'ZAR'

  if (!contractRef) throw new Error('Contract ref is required')
  if (!name) throw new Error('Name is required')
  if (!sectorRaw || !(VALID_SECTORS as readonly string[]).includes(sectorRaw)) {
    throw new Error(`Invalid sector: ${sectorRaw}`)
  }
  if (!statusRaw || !(VALID_STATUSES as readonly string[]).includes(statusRaw)) {
    throw new Error(`Invalid status: ${statusRaw}`)
  }
  if (!contractStartRaw) throw new Error('Contract start date is required')
  if (!contractEndRaw) throw new Error('Contract end date is required')

  const contractStart = new Date(`${contractStartRaw}T00:00:00.000Z`)
  const contractEnd = new Date(`${contractEndRaw}T00:00:00.000Z`)

  if (contractEnd <= contractStart) {
    throw new Error('Contract end must be after contract start')
  }

  if (shortName && shortName.length > 20) {
    throw new Error('Short name must be 20 characters or fewer')
  }

  const newProgramme = await prisma.programme.create({
    data: {
      contractRef,
      name,
      shortName,
      sector: sectorRaw as ProgrammeSector,
      status: statusRaw as ProgrammeStatus,
      contractStart,
      contractEnd,
      country,
      currency,
    },
  })

  try {
    await audit({
      action: 'CREATE',
      entityType: 'Programme',
      entityId: newProgramme.id,
      performedBy: profile.id,
      after: { contractRef, name, sector: sectorRaw, status: statusRaw },
    })
  } catch {
    // Audit failure must never block the primary action
  }

  redirect('/programmes')
}
```

- [ ] **Step 4: Create the form page**

Create `apps/web/app/(dashboard)/programmes/new/page.tsx`:

```tsx
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { createProgramme } from './actions'

const SECTORS = [
  { value: 'HEALTH', label: 'Health' },
  { value: 'IT', label: 'Information Technology' },
  { value: 'FLEET', label: 'Fleet' },
  { value: 'CONSTRUCTION', label: 'Construction' },
  { value: 'STATIONERY', label: 'Stationery' },
  { value: 'SECURITY', label: 'Security' },
  { value: 'OTHER', label: 'Other' },
]

export default async function NewProgrammePage() {
  await requireAdmin()

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>New Programme</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Create a new supply chain programme</p>
      </div>

      <form action={createProgramme} className="bg-white rounded-xl p-5 space-y-4" style={{ border: '1px solid #e2e8f0' }}>
        {[
          { id: 'contractRef', label: 'Contract Reference', type: 'text', required: true, placeholder: 'e.g. NACOSA-ARV-2026' },
          { id: 'name', label: 'Programme Name', type: 'text', required: true, placeholder: 'e.g. NACOSA ARV Supply Chain' },
          { id: 'shortName', label: 'Short Name (optional, max 20 chars)', type: 'text', required: false, placeholder: 'e.g. NACOSA ARV' },
          { id: 'country', label: 'Country', type: 'text', required: false, placeholder: 'ZA' },
          { id: 'currency', label: 'Currency', type: 'text', required: false, placeholder: 'ZAR' },
        ].map(({ id, label, type, required, placeholder }) => (
          <div key={id}>
            <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#64748b' }}>{label}</label>
            <input
              id={id}
              name={id}
              type={type}
              required={required}
              placeholder={placeholder}
              className="w-full rounded-lg px-3 py-2 text-sm"
              style={{ border: '1px solid #e2e8f0', color: '#0f172a', outline: 'none' }}
            />
          </div>
        ))}

        <div>
          <label htmlFor="sector" className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#64748b' }}>Sector</label>
          <select id="sector" name="sector" required className="w-full rounded-lg px-3 py-2 text-sm" style={{ border: '1px solid #e2e8f0', color: '#0f172a' }}>
            {SECTORS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="status" className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#64748b' }}>Status</label>
          <select id="status" name="status" defaultValue="ACTIVE" className="w-full rounded-lg px-3 py-2 text-sm" style={{ border: '1px solid #e2e8f0', color: '#0f172a' }}>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="contractStart" className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#64748b' }}>Contract Start</label>
            <input id="contractStart" name="contractStart" type="date" required className="w-full rounded-lg px-3 py-2 text-sm" style={{ border: '1px solid #e2e8f0', color: '#0f172a' }} />
          </div>
          <div>
            <label htmlFor="contractEnd" className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#64748b' }}>Contract End</label>
            <input id="contractEnd" name="contractEnd" type="date" required className="w-full rounded-lg px-3 py-2 text-sm" style={{ border: '1px solid #e2e8f0', color: '#0f172a' }} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2" style={{ borderTop: '1px solid #f1f5f9' }}>
          <a href="/programmes" className="px-4 py-2 rounded-lg text-sm font-semibold" style={{ color: '#64748b', textDecoration: 'none' }}>Cancel</a>
          <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: '#1e6e25' }}>
            Create Programme
          </button>
        </div>
      </form>
    </div>
  )
}
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run "app/\\(dashboard\\)/programmes/new/__tests__/actions.test.ts" 2>&1 | tail -15
```

Expected: 3 tests PASS.

- [ ] **Step 6: TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep "programmes/new" | head -10
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add "apps/web/app/(dashboard)/programmes/new/"
git commit -m "$(cat <<'EOF'
feat: SUPER_ADMIN create programme at /programmes/new

Form validates all fields server-side (contractRef, name, sector, status,
dates). Server Action creates programme, audits, redirects to /programmes list.
EOF
)"
```

---

## Task 7: User Assignment

**Files:**
- Create: `apps/web/app/(dashboard)/programmes/[id]/actions.ts`
- Create: `apps/web/app/(dashboard)/programmes/[id]/__tests__/actions.test.ts`
- Modify: `apps/web/app/(dashboard)/programmes/[id]/page.tsx`

- [ ] **Step 1: Write failing tests**

Create `apps/web/app/(dashboard)/programmes/[id]/__tests__/actions.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/auth/requireAdmin', () => ({
  requireAdmin: vi.fn(),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userProfile: { findUnique: vi.fn() },
    userProgrammeAccess: {
      upsert: vi.fn(),
      delete: vi.fn(),
    },
  },
}))
vi.mock('@/lib/audit', () => ({
  audit: vi.fn(),
}))
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

describe('addUserToProgramme', () => {
  beforeEach(() => { vi.resetAllMocks() })

  it('throws when called by non-admin', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    vi.mocked(requireAdmin).mockRejectedValue(new Error('Unauthorized'))

    const { addUserToProgramme } = await import('../actions')
    const fd = new FormData()
    fd.set('email', 'user@test.com')
    fd.set('role', 'FACILITY_CLERK')
    await expect(addUserToProgramme('prog-1', fd)).rejects.toThrow('Unauthorized')
  })

  it('throws when email not found', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(requireAdmin).mockResolvedValue({ id: 'admin-1', role: 'SUPER_ADMIN' } as never)
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue(null)

    const { addUserToProgramme } = await import('../actions')
    const fd = new FormData()
    fd.set('email', 'notfound@test.com')
    fd.set('role', 'FACILITY_CLERK')
    await expect(addUserToProgramme('prog-1', fd)).rejects.toThrow('User not found')
  })

  it('upserts UserProgrammeAccess row', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(requireAdmin).mockResolvedValue({ id: 'admin-1', role: 'SUPER_ADMIN' } as never)
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({ id: 'user-2', email: 'user@test.com', role: 'FACILITY_CLERK' } as never)
    vi.mocked(prisma.userProgrammeAccess.upsert).mockResolvedValue({} as never)

    const { addUserToProgramme } = await import('../actions')
    const fd = new FormData()
    fd.set('email', 'user@test.com')
    fd.set('role', 'FACILITY_CLERK')
    await addUserToProgramme('prog-1', fd)

    expect(prisma.userProgrammeAccess.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_programmeId: { userId: 'user-2', programmeId: 'prog-1' } },
        create: expect.objectContaining({ userId: 'user-2', programmeId: 'prog-1', role: 'FACILITY_CLERK' }),
      })
    )
  })
})

describe('removeUserFromProgramme', () => {
  beforeEach(() => { vi.resetAllMocks() })

  it('throws when called by non-admin', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    vi.mocked(requireAdmin).mockRejectedValue(new Error('Unauthorized'))

    const { removeUserFromProgramme } = await import('../actions')
    await expect(removeUserFromProgramme('prog-1', 'user-1')).rejects.toThrow('Unauthorized')
  })

  it('deletes the correct UserProgrammeAccess row', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(requireAdmin).mockResolvedValue({ id: 'admin-1', role: 'SUPER_ADMIN' } as never)
    vi.mocked(prisma.userProgrammeAccess.delete).mockResolvedValue({} as never)

    const { removeUserFromProgramme } = await import('../actions')
    await removeUserFromProgramme('prog-1', 'user-2')

    expect(prisma.userProgrammeAccess.delete).toHaveBeenCalledWith({
      where: { userId_programmeId: { userId: 'user-2', programmeId: 'prog-1' } },
    })
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run "app/\\(dashboard\\)/programmes/\\[id\\]/__tests__/actions.test.ts" 2>&1 | tail -15
```

Expected: FAIL (module not found).

- [ ] **Step 3: Create the actions**

Create `apps/web/app/(dashboard)/programmes/[id]/actions.ts`:

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import { audit } from '@/lib/audit'

const VALID_ROLES = [
  'SUPER_ADMIN', 'NATIONAL_TREASURY_OBSERVER', 'NDOH_OBSERVER',
  'PROVINCIAL_MANAGER', 'DISTRICT_OFFICER', 'FACILITY_CLERK',
  'WAREHOUSE_OPERATOR', 'DRIVER', 'NACOSA_PARTNER', 'CSF_TECHNICAL', 'SUPPLIER_ADMIN',
] as const

type UserRole = typeof VALID_ROLES[number]

export async function addUserToProgramme(programmeId: string, formData: FormData): Promise<void> {
  const admin = await requireAdmin()

  const email = (formData.get('email') as string | null)?.trim()?.toLowerCase()
  const roleRaw = formData.get('role') as string | null

  if (!email) throw new Error('Email is required')
  if (!roleRaw || !(VALID_ROLES as readonly string[]).includes(roleRaw)) {
    throw new Error(`Invalid role: ${roleRaw}`)
  }

  const user = await prisma.userProfile.findUnique({
    where: { email },
    select: { id: true },
  })
  if (!user) throw new Error(`User not found: ${email}`)

  await prisma.userProgrammeAccess.upsert({
    where: { userId_programmeId: { userId: user.id, programmeId } },
    update: { role: roleRaw as UserRole },
    create: { userId: user.id, programmeId, role: roleRaw as UserRole },
  })

  try {
    await audit({
      action: 'CREATE',
      entityType: 'UserProgrammeAccess',
      entityId: `${user.id}:${programmeId}`,
      performedBy: admin.id,
      after: { userId: user.id, programmeId, role: roleRaw },
    })
  } catch { /* audit failure must not block */ }

  revalidatePath(`/programmes/${programmeId}`)
}

export async function removeUserFromProgramme(programmeId: string, userId: string): Promise<void> {
  const admin = await requireAdmin()

  await prisma.userProgrammeAccess.delete({
    where: { userId_programmeId: { userId, programmeId } },
  })

  try {
    await audit({
      action: 'DELETE',
      entityType: 'UserProgrammeAccess',
      entityId: `${userId}:${programmeId}`,
      performedBy: admin.id,
      before: { userId, programmeId },
    })
  } catch { /* audit failure must not block */ }

  revalidatePath(`/programmes/${programmeId}`)
}
```

- [ ] **Step 4: Extend the programme detail page with Users section**

In `apps/web/app/(dashboard)/programmes/[id]/page.tsx`, add these imports at the top (after existing imports):

```tsx
import { prisma } from '@/lib/prisma'  // already imported
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { addUserToProgramme, removeUserFromProgramme } from './actions'
```

Then, in the `ProgrammeSettingsPage` component, after the existing `if (!programme) notFound()` line, add a users query:

```tsx
  // Fetch users with programme access
  const accessRows = await prisma.userProgrammeAccess.findMany({
    where: { programmeId: params.id },
    include: {
      // UserProgrammeAccess doesn't have a UserProfile relation by default;
      // fetch UserProfile separately via userId
    },
  })
  const userIds = accessRows.map(r => r.userId)
  const users = await prisma.userProfile.findMany({
    where: { id: { in: userIds } },
    select: { id: true, email: true, name: true, role: true },
  })
  const userMap = Object.fromEntries(users.map(u => [u.id, u]))
```

And at the end of the JSX return (before the closing `</div>`), add the Users section:

```tsx
      {/* Users section */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold" style={{ color: '#0f172a' }}>Programme Users</h2>

        {/* Users table */}
        {accessRows.length > 0 ? (
          <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  {['Email', 'Name', 'Role', ''].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {accessRows.map((row, idx) => {
                  const u = userMap[row.userId]
                  return (
                    <tr key={row.id} style={{ borderBottom: idx < accessRows.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                      <td className="px-4 py-2.5 text-xs" style={{ color: '#475569' }}>{u?.email ?? row.userId}</td>
                      <td className="px-4 py-2.5 text-xs" style={{ color: '#475569' }}>{u?.name ?? '—'}</td>
                      <td className="px-4 py-2.5">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: '#f0fdf4', color: '#16a34a' }}>
                          {row.role.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <form action={removeUserFromProgramme.bind(null, params.id, row.userId)}>
                          <button type="submit" className="text-xs font-semibold" style={{ color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer' }}>
                            Remove
                          </button>
                        </form>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs" style={{ color: '#94a3b8' }}>No users assigned to this programme.</p>
        )}

        {/* Add user form */}
        <div className="bg-white rounded-xl p-4" style={{ border: '1px solid #e2e8f0' }}>
          <p className="text-xs font-bold mb-3" style={{ color: '#475569' }}>Add User</p>
          <form action={addUserToProgramme.bind(null, params.id)} className="flex items-end gap-3">
            <div className="flex-1">
              <label htmlFor="email" className="block text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: '#94a3b8' }}>Email</label>
              <input
                id="email" name="email" type="email" required
                placeholder="user@example.com"
                className="w-full rounded-lg px-3 py-2 text-xs"
                style={{ border: '1px solid #e2e8f0', color: '#0f172a' }}
              />
            </div>
            <div>
              <label htmlFor="role" className="block text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: '#94a3b8' }}>Role</label>
              <select id="role" name="role" className="rounded-lg px-3 py-2 text-xs" style={{ border: '1px solid #e2e8f0', color: '#0f172a' }}>
                {['FACILITY_CLERK', 'WAREHOUSE_OPERATOR', 'DISTRICT_OFFICER', 'PROVINCIAL_MANAGER',
                  'NATIONAL_TREASURY_OBSERVER', 'NDOH_OBSERVER', 'SUPPLIER_ADMIN', 'NACOSA_PARTNER',
                  'CSF_TECHNICAL', 'DRIVER'].map(r => (
                  <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white" style={{ background: '#1e6e25' }}>
              Add
            </button>
          </form>
        </div>
      </div>
```

The full updated `apps/web/app/(dashboard)/programmes/[id]/page.tsx` should look like:

```tsx
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import { addUserToProgramme, removeUserFromProgramme } from './actions'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  DRAFT:     { label: 'Draft',     className: 'bg-gray-100 text-gray-600' },
  ACTIVE:    { label: 'Active',    className: 'bg-green-50 text-green-700' },
  SUSPENDED: { label: 'Suspended', className: 'bg-yellow-50 text-yellow-700' },
  CLOSED:    { label: 'Closed',    className: 'bg-red-50 text-red-600' },
}

export default async function ProgrammeSettingsPage({ params }: { params: { id: string } }) {
  await requireAdmin()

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

  // Fetch users with programme access
  const accessRows = await prisma.userProgrammeAccess.findMany({
    where: { programmeId: params.id },
    orderBy: { createdAt: 'asc' },
  })
  const userIds = accessRows.map(r => r.userId)
  const users = userIds.length > 0
    ? await prisma.userProfile.findMany({
        where: { id: { in: userIds } },
        select: { id: true, email: true, name: true, role: true },
      })
    : []
  const userMap = Object.fromEntries(users.map(u => [u.id, u]))

  const style = STATUS_STYLE[programme.status] ?? { label: programme.status, className: 'bg-gray-100 text-gray-600' }

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Programme Settings</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>{programme.contractRef}</p>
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
          { label: 'Manager Phone (WhatsApp alerts)', value: programme.managerPhone ?? '—' },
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

      {/* Users section */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold" style={{ color: '#0f172a' }}>Programme Users</h2>

        {accessRows.length > 0 ? (
          <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  {['Email', 'Name', 'Role', ''].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {accessRows.map((row, idx) => {
                  const u = userMap[row.userId]
                  return (
                    <tr key={row.id} style={{ borderBottom: idx < accessRows.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                      <td className="px-4 py-2.5 text-xs" style={{ color: '#475569' }}>{u?.email ?? row.userId}</td>
                      <td className="px-4 py-2.5 text-xs" style={{ color: '#475569' }}>{u?.name ?? '—'}</td>
                      <td className="px-4 py-2.5">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: '#f0fdf4', color: '#16a34a' }}>
                          {row.role.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <form action={removeUserFromProgramme.bind(null, params.id, row.userId)}>
                          <button type="submit" className="text-xs font-semibold" style={{ color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer' }}>
                            Remove
                          </button>
                        </form>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs" style={{ color: '#94a3b8' }}>No users assigned to this programme.</p>
        )}

        <div className="bg-white rounded-xl p-4" style={{ border: '1px solid #e2e8f0' }}>
          <p className="text-xs font-bold mb-3" style={{ color: '#475569' }}>Add User</p>
          <form action={addUserToProgramme.bind(null, params.id)} className="flex items-end gap-3">
            <div className="flex-1">
              <label htmlFor="email" className="block text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: '#94a3b8' }}>Email</label>
              <input
                id="email" name="email" type="email" required
                placeholder="user@example.com"
                className="w-full rounded-lg px-3 py-2 text-xs"
                style={{ border: '1px solid #e2e8f0', color: '#0f172a' }}
              />
            </div>
            <div>
              <label htmlFor="role" className="block text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: '#94a3b8' }}>Role</label>
              <select id="role" name="role" className="rounded-lg px-3 py-2 text-xs" style={{ border: '1px solid #e2e8f0', color: '#0f172a' }}>
                {['FACILITY_CLERK', 'WAREHOUSE_OPERATOR', 'DISTRICT_OFFICER', 'PROVINCIAL_MANAGER',
                  'NATIONAL_TREASURY_OBSERVER', 'NDOH_OBSERVER', 'SUPPLIER_ADMIN', 'NACOSA_PARTNER',
                  'CSF_TECHNICAL', 'DRIVER'].map(r => (
                  <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white" style={{ background: '#1e6e25' }}>
              Add
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run "app/\\(dashboard\\)/programmes/\\[id\\]/__tests__/actions.test.ts" 2>&1 | tail -15
```

Expected: 5 tests PASS.

- [ ] **Step 6: TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep "programmes/\[id\]" | head -10
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add "apps/web/app/(dashboard)/programmes/[id]/"
git commit -m "$(cat <<'EOF'
feat: user assignment on programme detail page

SUPER_ADMIN can add (email + role) or remove users from a programme.
addUserToProgramme upserts UserProgrammeAccess; removeUserFromProgramme deletes.
Both actions audit and revalidatePath.
EOF
)"
```

---

## Task 8: Fix Hardcoded Programme IDs

**Files:**
- Modify: `apps/web/app/(supplier)/supplier/page.tsx`
- Modify: `apps/web/app/(supplier)/supplier/actions.ts`
- Modify: `apps/web/app/(supplier)/supplier/declare/page.tsx`
- Modify: `apps/web/app/(dashboard)/orders/actions.ts`
- Modify: `apps/web/app/(dashboard)/funds/actions.ts`

- [ ] **Step 1: Verify the 5 hardcoded locations**

```bash
grep -rn "prog_rt75_2025" "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/" --include="*.ts" --include="*.tsx" | grep -v "node_modules\|\.next\|__tests__"
```

Expected: 7 occurrences across 5 files.

- [ ] **Step 2: Fix supplier/page.tsx**

In `apps/web/app/(supplier)/supplier/page.tsx`, add the import at the top:

```ts
import { getProgrammeId } from '@/lib/programme'
```

Then replace both occurrences of `programmeId: 'prog_rt75_2025'` with `programmeId: getProgrammeId()`.

Note: `getProgrammeId()` is synchronous and reads from `next/headers`. It can be called at module scope inside Server Components.

- [ ] **Step 3: Fix supplier/actions.ts**

In `apps/web/app/(supplier)/supplier/actions.ts`, add the import:

```ts
import { getProgrammeId } from '@/lib/programme'
```

Replace both occurrences of `'prog_rt75_2025'` with `getProgrammeId()`.

- [ ] **Step 4: Fix supplier/declare/page.tsx**

In `apps/web/app/(supplier)/supplier/declare/page.tsx`, add the import:

```ts
import { getProgrammeId } from '@/lib/programme'
```

Replace `programmeId: 'prog_rt75_2025'` with `programmeId: getProgrammeId()`.

- [ ] **Step 5: Fix orders/actions.ts**

In `apps/web/app/(dashboard)/orders/actions.ts`, add the import:

```ts
import { getProgrammeId } from '@/lib/programme'
```

Replace `programmeId: 'prog_rt75_2025'` with `programmeId: getProgrammeId()`.

- [ ] **Step 6: Fix funds/actions.ts**

In `apps/web/app/(dashboard)/funds/actions.ts`, add the import:

```ts
import { getProgrammeId } from '@/lib/programme'
```

Replace `programmeId: 'prog_rt75_2025'` with `programmeId: getProgrammeId()`.

- [ ] **Step 7: Verify no hardcoded IDs remain**

```bash
grep -rn "prog_rt75_2025" "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/" --include="*.ts" --include="*.tsx" | grep -v "node_modules\|\.next\|__tests__"
```

Expected: no output.

- [ ] **Step 8: TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep -E "supplier|orders|funds" | head -10
```

Expected: no new errors.

- [ ] **Step 9: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add "apps/web/app/(supplier)/supplier/page.tsx" \
        "apps/web/app/(supplier)/supplier/actions.ts" \
        "apps/web/app/(supplier)/supplier/declare/page.tsx" \
        "apps/web/app/(dashboard)/orders/actions.ts" \
        "apps/web/app/(dashboard)/funds/actions.ts"
git commit -m "$(cat <<'EOF'
fix: replace hardcoded prog_rt75_2025 with getProgrammeId() in 5 files

All programmeId references now read from the X-Programme-Id header,
enabling true multi-tenancy isolation.
EOF
)"
```

---

## Task 9: NACOSA ARV Seed + Test Accounts

**Files:**
- Modify: `packages/database/prisma/seed.ts`
- Create: `docs/test-accounts.md`

- [ ] **Step 1: Create test-accounts.md**

Create `docs/test-accounts.md`:

```md
# Test Accounts

These accounts require manual creation in Supabase Auth (Dashboard → Authentication → Users).
Prisma seed creates the `UserProfile` and `UserProgrammeAccess` rows with the UUIDs below.

## RT75-2025 Programme (existing)

| Email | Password | Role | UUID |
|-------|----------|------|------|
| admin@nhscp.gov.za | TestNHSCP2026! | SUPER_ADMIN | *(existing — from Sprint 1 seed)* |

## NACOSA ARV Programme (Sprint 9)

| Email | Password | Role | Programme | UUID |
|-------|----------|------|-----------|------|
| supplier@nacosa.co.za | TestNACOSA2026! | SUPPLIER_ADMIN | NACOSA-ARV-2026 | `00000000-0000-0000-0000-nacosa-sup01` |
| treasury2@nacosa.co.za | TestNACOSA2026! | NATIONAL_TREASURY_OBSERVER | NACOSA-ARV-2026 | `00000000-0000-0000-0000-nacosa-obs01` |

## Creating in Supabase Dashboard

1. Go to: Supabase Dashboard → Authentication → Users → Add User
2. Enter email + password from table above
3. Copy the generated UUID from Supabase
4. Update the UUIDs in `seed.ts` if they differ from the placeholder UUIDs
5. Re-run seed: `cd packages/database && npx prisma db seed`

> Note: Supabase Auth users cannot be created via seed (no admin SDK access in seed context).
> The `UserProfile` and `UserProgrammeAccess` rows ARE seeded automatically.
```

- [ ] **Step 2: Add NACOSA ARV data to seed.ts**

In `packages/database/prisma/seed.ts`, before the `main()` function call at the bottom, add a new section. First, find the location after the products/suppliers/contractLines logic and before `console.log('\nSeeding complete.')`:

Append this block (before the `console.log('\nSeeding complete.')` line):

```ts
  // ─── NACOSA ARV PROGRAMME ─────────────────────────────────────────────────

  await prisma.programme.upsert({
    where: { contractRef: 'NACOSA-ARV-2026' },
    update: { name: 'NACOSA ARV Supply Chain', shortName: 'NACOSA ARV', status: 'ACTIVE' },
    create: {
      id: 'prog_nacosa_arv_2026',
      contractRef: 'NACOSA-ARV-2026',
      name: 'NACOSA ARV Supply Chain',
      shortName: 'NACOSA ARV',
      sector: 'HEALTH',
      status: 'ACTIVE',
      contractStart: new Date('2026-01-01T00:00:00.000Z'),
      contractEnd:   new Date('2028-12-31T00:00:00.000Z'),
      country: 'ZA',
      currency: 'ZAR',
    },
  })
  console.log('✓ NACOSA ARV programme')

  // NACOSA ARV products
  const ARV_PRODUCTS = [
    {
      id: 'prod_arv_tld',
      sku: 'ARV-TLD-030',
      name: 'TLD (Tenofovir/Lamivudine/Dolutegravir) 30-tablet pack',
      category: ProductCategory.MEDICINE,
      tenderRef: 'NACOSA-ARV-2026',
      shelfLifeDays: 730,
      unitOfMeasure: 'pack',
      unitsPerCarton: 100,
      innName: 'Tenofovir/Lamivudine/Dolutegravir',
      emlListed: true,
    },
    {
      id: 'prod_arv_abc3tc',
      sku: 'ARV-ABC3TC-060',
      name: 'Abacavir/Lamivudine 60-tablet pack (paediatric)',
      category: ProductCategory.MEDICINE,
      tenderRef: 'NACOSA-ARV-2026',
      shelfLifeDays: 730,
      unitOfMeasure: 'pack',
      unitsPerCarton: 50,
      innName: 'Abacavir/Lamivudine',
      emlListed: true,
    },
  ]

  for (const p of ARV_PRODUCTS) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: { name: p.name },
      create: {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        tenderRef: p.tenderRef,
        shelfLifeDays: p.shelfLifeDays,
        unitOfMeasure: p.unitOfMeasure,
        unitsPerCarton: p.unitsPerCarton,
        innName: p.innName,
        emlListed: p.emlListed,
        manufacturer: null,
        countryOfOrigin: null,
        active: true,
      },
    })
  }
  console.log(`✓ ${ARV_PRODUCTS.length} NACOSA ARV products`)

  // ContractLines — 3 existing RT75 suppliers get lines for NACOSA ARV programme
  const ARV_CONTRACT_LINES = [
    { supplierCode: 'RT75-002', sku: 'ARV-TLD-030',    unitPriceZar: 45.00,  localContentPct: null },
    { supplierCode: 'RT75-003', sku: 'ARV-TLD-030',    unitPriceZar: 43.50,  localContentPct: null },
    { supplierCode: 'RT75-024', sku: 'ARV-ABC3TC-060', unitPriceZar: 62.00,  localContentPct: null },
  ]

  let arvClCount = 0
  for (const cl of ARV_CONTRACT_LINES) {
    const supplier = supplierByCode[cl.supplierCode]
    const product = productBySku[cl.sku]
    if (!supplier || !product) {
      console.warn(`  ⚠ Skipping ARV ContractLine — missing supplier ${cl.supplierCode} or product ${cl.sku}`)
      continue
    }
    await prisma.contractLine.upsert({
      where: { supplierId_productId: { supplierId: supplier.id, productId: product.id } },
      update: { unitPriceZar: cl.unitPriceZar },
      create: {
        supplierId: supplier.id,
        productId: product.id,
        unitPriceZar: cl.unitPriceZar,
        localContentPct: cl.localContentPct,
      },
    })
    arvClCount++
  }
  console.log(`✓ ${arvClCount} NACOSA ARV contract lines`)

  // NACOSA test user profiles (UUIDs must match Supabase Auth — see docs/test-accounts.md)
  const NACOSA_TEST_USERS = [
    {
      id: '00000000-0000-0000-0000-nacosa-sup01',
      email: 'supplier@nacosa.co.za',
      name: 'NACOSA Supplier Admin',
      role: 'SUPPLIER_ADMIN' as const,
    },
    {
      id: '00000000-0000-0000-0000-nacosa-obs01',
      email: 'treasury2@nacosa.co.za',
      name: 'NACOSA Treasury Observer',
      role: 'NATIONAL_TREASURY_OBSERVER' as const,
    },
  ]

  for (const u of NACOSA_TEST_USERS) {
    await prisma.userProfile.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role },
      create: { id: u.id, email: u.email, name: u.name, role: u.role, active: true },
    })

    // Fetch profile after upsert (id may differ if email-based upsert found a different id)
    const profile = await prisma.userProfile.findUnique({ where: { email: u.email } })
    if (!profile) continue

    await prisma.userProgrammeAccess.upsert({
      where: { userId_programmeId: { userId: profile.id, programmeId: 'prog_nacosa_arv_2026' } },
      update: { role: u.role },
      create: { userId: profile.id, programmeId: 'prog_nacosa_arv_2026', role: u.role },
    })
  }
  console.log(`✓ ${NACOSA_TEST_USERS.length} NACOSA ARV test users + access rows`)
```

- [ ] **Step 3: Check if ProductCategory has MEDICINE**

```bash
grep "MEDICINE\|ProductCategory" "/Users/duanewebber1/Documents/Other Projects/NHSCP/packages/database/prisma/schema.prisma" | head -10
```

If `MEDICINE` doesn't exist in `ProductCategory`, use `OTHER` instead. Check the enum and use the appropriate value.

- [ ] **Step 4: Validate seed compiles**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/packages/database"
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors. If ProductCategory.MEDICINE doesn't exist, fix to use the correct enum value.

- [ ] **Step 5: Commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git add packages/database/prisma/seed.ts docs/test-accounts.md
git commit -m "$(cat <<'EOF'
feat: NACOSA ARV programme seed — programme, 2 ARV products, 3 contract lines, 2 test users

Second programme (NACOSA-ARV-2026) enables end-to-end isolation testing.
Test user UUIDs documented in docs/test-accounts.md for manual Supabase auth creation.
EOF
)"
```

---

## Task 10: Final Validation

**Files:** none (validation only)

- [ ] **Step 1: Run all tests**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx vitest run 2>&1 | tail -30
```

Expected: 80+ tests pass, 0 failures.

- [ ] **Step 2: Prisma validate**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
npx prisma validate --schema packages/database/prisma/schema.prisma 2>&1
```

Expected: `The schema at ... is valid 🚀`

- [ ] **Step 3: Full TypeScript check**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web"
npx tsc --noEmit 2>&1 | grep -v "node_modules" | head -30
```

Expected: no errors.

- [ ] **Step 4: Verify no hardcoded programme IDs remain**

```bash
grep -rn "prog_rt75_2025" "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/app/" --include="*.ts" --include="*.tsx" | grep -v "node_modules\|\.next\|__tests__"
```

Expected: no output.

- [ ] **Step 5: Check new files exist**

```bash
ls "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/app/(auth)/select-programme/"
ls "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/app/(dashboard)/programmes/new/"
ls "/Users/duanewebber1/Documents/Other Projects/NHSCP/apps/web/app/(dashboard)/programmes/[id]/"
```

Expected: actions.ts and page.tsx present in each directory.

- [ ] **Step 6: Final commit**

```bash
cd "/Users/duanewebber1/Documents/Other Projects/NHSCP"
rm -f .git/index.lock
git log --oneline -10
```

Report the last 10 commits to confirm all 9 feature commits are present.

---

## Spec Coverage Self-Review

| Spec Requirement | Task | Status |
|------------------|------|--------|
| `getProgrammeId()` reads X-Programme-Id header | Task 1 | ✅ |
| `getProgramme()` cached via React cache() | Task 1 | ✅ |
| Deprecated `getProgrammeContext()` kept | Task 1 | ✅ |
| Middleware reads nhscp-prog cookie | Task 2 | ✅ |
| SUPER_ADMIN trusts cookie without DB check | Task 2 | ✅ |
| Non-admin validated via UserProgrammeAccess count | Task 2 | ✅ |
| Single-programme users auto-get cookie | Task 2 | ✅ |
| Stale access clears cookie + redirects | Task 2 | ✅ |
| Cookie: httpOnly, SameSite=Lax, MaxAge=30d | Tasks 2+3 | ✅ |
| /select-programme card grid, no layout wrapper | Task 3 | ✅ |
| Zero-JS form submit (button fills whole card) | Task 3 | ✅ |
| SUPER_ADMIN sees all active programmes | Task 3 | ✅ |
| Sector icons inline SVG | Task 3 | ✅ |
| Nav dynamic programme chip | Task 4 | ✅ |
| canSwitch gates ⇄ icon + Link | Task 4 | ✅ |
| /programmes list for SUPER_ADMIN | Task 5 | ✅ |
| /programmes/new create form | Task 6 | ✅ |
| createProgramme validates + audits | Task 6 | ✅ |
| /programmes/[id] Users section | Task 7 | ✅ |
| addUserToProgramme + removeUserFromProgramme | Task 7 | ✅ |
| 5 hardcoded IDs fixed | Task 8 | ✅ |
| NACOSA ARV programme seeded | Task 9 | ✅ |
| 2 ARV products seeded | Task 9 | ✅ |
| 3 supplier ContractLines seeded | Task 9 | ✅ |
| Test user accounts documented | Task 9 | ✅ |
| 80+ tests pass | Task 10 | ✅ |
