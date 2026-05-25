// @vitest-environment node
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
    programme: {
      findUnique: vi.fn(),
    },
  },
}))

describe('selectProgramme', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('sets nhscp-prog cookie and redirects to /dashboard for non-admin with access', async () => {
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
    vi.mocked(prisma.programme.findUnique).mockResolvedValue({ id: 'prog_rt75_2025', status: 'ACTIVE' } as never)

    const { selectProgramme } = await import('../actions')
    await selectProgramme('prog_rt75_2025')

    expect(mockSet).toHaveBeenCalledWith('nhscp-prog', 'prog_rt75_2025', expect.objectContaining({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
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

  it('redirects to /select-programme when profile is null (unprovisioned user)', async () => {
    const { createClient } = await import('@/lib/supabase/server')
    const { redirect } = await import('next/navigation')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(createClient).mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }) },
    } as ReturnType<typeof createClient>)
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue(null)

    const { selectProgramme } = await import('../actions')
    await selectProgramme('prog_rt75_2025')

    expect(redirect).toHaveBeenCalledWith('/select-programme')
  })

  it('redirects to /select-programme when non-admin has no access row', async () => {
    const { createClient } = await import('@/lib/supabase/server')
    const { redirect } = await import('next/navigation')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(createClient).mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }) },
    } as ReturnType<typeof createClient>)
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({ role: 'FACILITY_CLERK' } as never)
    vi.mocked(prisma.userProgrammeAccess.count).mockResolvedValue(0)

    const { selectProgramme } = await import('../actions')
    await selectProgramme('prog_rt75_2025')

    expect(redirect).toHaveBeenCalledWith('/select-programme')
  })

  it('SUPER_ADMIN skips access check but requires programme to be ACTIVE', async () => {
    const { cookies } = await import('next/headers')
    const { redirect } = await import('next/navigation')
    const { createClient } = await import('@/lib/supabase/server')
    const { prisma } = await import('@/lib/prisma')

    const mockSet = vi.fn()
    vi.mocked(cookies).mockReturnValue({ set: mockSet } as ReturnType<typeof cookies>)
    vi.mocked(createClient).mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'admin-1' } } }) },
    } as ReturnType<typeof createClient>)
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({ role: 'SUPER_ADMIN' } as never)
    vi.mocked(prisma.programme.findUnique).mockResolvedValue({ id: 'prog_rt75_2025', status: 'ACTIVE' } as never)

    const { selectProgramme } = await import('../actions')
    await selectProgramme('prog_rt75_2025')

    expect(prisma.userProgrammeAccess.count).not.toHaveBeenCalled()
    expect(mockSet).toHaveBeenCalledWith('nhscp-prog', 'prog_rt75_2025', expect.any(Object))
    expect(redirect).toHaveBeenCalledWith('/dashboard')
  })

  it('redirects to /select-programme when programme is not ACTIVE', async () => {
    const { createClient } = await import('@/lib/supabase/server')
    const { redirect } = await import('next/navigation')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(createClient).mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'admin-1' } } }) },
    } as ReturnType<typeof createClient>)
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({ role: 'SUPER_ADMIN' } as never)
    vi.mocked(prisma.programme.findUnique).mockResolvedValue({ id: 'prog_closed', status: 'CLOSED' } as never)

    const { selectProgramme } = await import('../actions')
    await selectProgramme('prog_closed')

    expect(redirect).toHaveBeenCalledWith('/select-programme')
  })

  // Security: format guard must reject malformed inputs without touching the DB
  it.each([
    ['empty string', ''],
    ['SQL injection attempt', "'; DROP TABLE programmes; --"],
    ['path traversal', '../../../etc/passwd'],
    ['oversized input', 'prog_' + 'a'.repeat(200)],
    ['wrong prefix', 'programme_rt75_2025'],
  ])('redirects without DB hit for malformed id: %s', async (_label, badId) => {
    const { redirect } = await import('next/navigation')
    const { prisma } = await import('@/lib/prisma')

    const { selectProgramme } = await import('../actions')
    await selectProgramme(badId)

    expect(redirect).toHaveBeenCalledWith('/select-programme')
    expect(prisma.userProfile.findUnique).not.toHaveBeenCalled()
    expect(prisma.userProgrammeAccess.count).not.toHaveBeenCalled()
    expect(prisma.programme.findUnique).not.toHaveBeenCalled()
  })
})
