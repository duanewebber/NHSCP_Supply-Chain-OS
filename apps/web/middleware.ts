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

  // Refresh session — required for Server Components to read auth state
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
