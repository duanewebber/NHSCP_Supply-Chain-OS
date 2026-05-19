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
