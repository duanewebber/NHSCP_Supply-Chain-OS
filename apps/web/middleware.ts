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

// Programme IDs are slug-like: letters, digits, hyphens, underscores, 1–64 chars
const PROGRAMME_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/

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

// Wrap any promise with a timeout that rejects on expiry
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`DB call timed out after ${ms}ms`)), ms)
    ),
  ])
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

  // Refresh session — required for Server Components to read auth state
  let user: Awaited<ReturnType<typeof supabase.auth.getUser>>['data']['user'] = null
  try {
    const result = await Promise.race([
      supabase.auth.getUser(),
      new Promise<{ data: { user: null } }>((resolve) =>
        setTimeout(() => resolve({ data: { user: null } }), 3000)
      ),
    ])
    user = result.data.user
  } catch (err) {
    console.error('[middleware] getUser timed out or failed:', err)
    // Treat as unauthenticated — do not expose error details to client
  }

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
    const redirectResponse = NextResponse.redirect(redirectUrl)
    supabaseResponse.cookies.getAll().forEach(c =>
      redirectResponse.cookies.set(c.name, c.value)
    )
    return redirectResponse
  }

  if (user && (isAuthRoute || isRootRoute)) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/dashboard'
    const redirectResponse = NextResponse.redirect(redirectUrl)
    supabaseResponse.cookies.getAll().forEach(c =>
      redirectResponse.cookies.set(c.name, c.value)
    )
    return redirectResponse
  }

  // ── Programme context injection ─────────────────────────────────────────────
  if (user && !shouldSkipProgramme(pathname)) {
    const admin = adminClient()
    const rawCookie = request.cookies.get('nhscp-prog')?.value
    // Validate cookie format before using — prevents header injection
    const progCookie = rawCookie && PROGRAMME_ID_RE.test(rawCookie) ? rawCookie : null

    if (!progCookie) {
      // Fetch role and accessible programme IDs in parallel
      let profileRes: { data: { role: string } | null; error: unknown }
      let accessRes: { data: { programmeId: string }[] | null; error: unknown }

      try {
        ;[profileRes, accessRes] = await withTimeout(
          Promise.all([
            admin.from('UserProfile').select('role').eq('id', user.id).single() as unknown as Promise<typeof profileRes>,
            admin.from('UserProgrammeAccess').select('programmeId').eq('userId', user.id) as unknown as Promise<typeof accessRes>,
          ]),
          5000,
        )
      } catch (err) {
        console.error('[middleware] DB lookup failed (no-cookie path):', err)
        return new NextResponse('Service Unavailable', { status: 503 })
      }

      if (profileRes.error || accessRes.error) {
        console.error('[middleware] DB error (no-cookie path):', profileRes.error ?? accessRes.error)
        return new NextResponse('Service Unavailable', { status: 503 })
      }

      const isSuperAdmin = profileRes.data?.role === 'SUPER_ADMIN'
      const programmes: { programmeId: string }[] = accessRes.data ?? []

      if (isSuperAdmin || programmes.length !== 1) {
        // Multi-programme user or SUPER_ADMIN — must choose
        const redirectUrl = request.nextUrl.clone()
        redirectUrl.pathname = '/select-programme'
        const redirectResponse = NextResponse.redirect(redirectUrl)
        supabaseResponse.cookies.getAll().forEach(c =>
          redirectResponse.cookies.set(c.name, c.value)
        )
        return redirectResponse
      }

      // Auto-inject for single-programme users — set cookie + header
      const rawProgrammeId = programmes[0].programmeId
      if (!PROGRAMME_ID_RE.test(rawProgrammeId)) {
        console.error('[middleware] Invalid programmeId format in DB:', rawProgrammeId)
        return new NextResponse('Internal Server Error', { status: 500 })
      }
      const programmeId = rawProgrammeId
      const response = NextResponse.next({ request })
      supabaseResponse.cookies.getAll().forEach(c =>
        response.cookies.set(c.name, c.value)
      )
      response.cookies.set('nhscp-prog', programmeId, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30, // 30 days
        secure: process.env.NODE_ENV === 'production',
      })
      response.headers.set('X-Programme-Id', programmeId)
      return response
    }

    // Cookie present and format-valid — validate access
    let profile: { role: string } | null = null

    try {
      const res = await withTimeout(
        admin.from('UserProfile').select('role').eq('id', user.id).single() as unknown as Promise<{ data: { role: string } | null; error: unknown }>,
        5000,
      )
      if (res.error) {
        console.error('[middleware] DB error fetching profile (cookie path):', res.error)
        return new NextResponse('Service Unavailable', { status: 503 })
      }
      profile = res.data
    } catch (err) {
      console.error('[middleware] DB timeout fetching profile (cookie path):', err)
      return new NextResponse('Service Unavailable', { status: 503 })
    }

    const isSuperAdmin = profile?.role === 'SUPER_ADMIN'

    if (isSuperAdmin) {
      // Trust validated-format cookie without DB access check
      supabaseResponse.headers.set('X-Programme-Id', progCookie)
      return supabaseResponse
    }

    // Non-admin: verify access still exists
    let count: number | null = null

    try {
      const res = await withTimeout(
        admin
          .from('UserProgrammeAccess')
          .select('*', { count: 'exact', head: true })
          .eq('userId', user.id)
          .eq('programmeId', progCookie) as unknown as Promise<{ count: number | null; error: unknown }>,
        5000,
      )
      if (res.error) {
        console.error('[middleware] DB error checking access (cookie path):', res.error)
        return new NextResponse('Service Unavailable', { status: 503 })
      }
      count = res.count
    } catch (err) {
      console.error('[middleware] DB timeout checking access (cookie path):', err)
      return new NextResponse('Service Unavailable', { status: 503 })
    }

    if (!count) {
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
