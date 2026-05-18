import { describe, it, expect, vi, beforeEach } from 'vitest'

// redirect() throws in Next.js production; vi.fn() returns undefined in tests.
// We add a return guard after redirect() in the implementation to satisfy TypeScript.
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/prisma', () => ({
  prisma: { userProfile: { findUnique: vi.fn() } },
}))

import { requireProvinceAccess } from '../auth/scopeGuard'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

function mockAuth(userId: string | null) {
  vi.mocked(createClient).mockReturnValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: userId ? { id: userId } : null } }) },
  } as any)
}

function mockProfile(overrides: Record<string, unknown> = {}) {
  vi.mocked(prisma.userProfile.findUnique).mockResolvedValue({
    id: 'user_1', role: 'DISTRICT_OFFICER', provinceId: 'province_GP', active: true,
    ...overrides,
  } as any)
}

describe('requireProvinceAccess', () => {
  beforeEach(() => vi.clearAllMocks())

  it('redirects to /login when no authenticated user', async () => {
    mockAuth(null)
    await requireProvinceAccess('province_GP')
    expect(redirect).toHaveBeenCalledWith('/login')
  })

  it('redirects to /login when profile not found', async () => {
    mockAuth('user_1')
    vi.mocked(prisma.userProfile.findUnique).mockResolvedValue(null)
    await requireProvinceAccess('province_GP')
    expect(redirect).toHaveBeenCalledWith('/login')
  })

  it('redirects to /login when profile is inactive', async () => {
    mockAuth('user_1')
    mockProfile({ active: false })
    await requireProvinceAccess('province_GP')
    expect(redirect).toHaveBeenCalledWith('/login')
  })

  it('allows SUPER_ADMIN to access any province', async () => {
    mockAuth('admin_1')
    mockProfile({ role: 'SUPER_ADMIN', provinceId: 'province_WC' })
    await expect(requireProvinceAccess('province_GP')).resolves.toBeUndefined()
    expect(redirect).not.toHaveBeenCalled()
  })

  it('allows NATIONAL_TREASURY_OBSERVER to access any province', async () => {
    mockAuth('obs_1')
    mockProfile({ role: 'NATIONAL_TREASURY_OBSERVER', provinceId: null })
    await expect(requireProvinceAccess('province_KZN')).resolves.toBeUndefined()
    expect(redirect).not.toHaveBeenCalled()
  })

  it('allows NDOH_OBSERVER to access any province', async () => {
    mockAuth('obs_2')
    mockProfile({ role: 'NDOH_OBSERVER', provinceId: null })
    await expect(requireProvinceAccess('province_EC')).resolves.toBeUndefined()
    expect(redirect).not.toHaveBeenCalled()
  })

  it('allows a user to access their own province', async () => {
    mockAuth('user_gp')
    mockProfile({ role: 'PROVINCIAL_MANAGER', provinceId: 'province_GP' })
    await expect(requireProvinceAccess('province_GP')).resolves.toBeUndefined()
    expect(redirect).not.toHaveBeenCalled()
  })

  it('throws on cross-province access attempt', async () => {
    mockAuth('user_kzn')
    mockProfile({ role: 'DISTRICT_OFFICER', provinceId: 'province_KZN' })
    await expect(requireProvinceAccess('province_GP')).rejects.toThrow(/cross-province/)
  })
})
