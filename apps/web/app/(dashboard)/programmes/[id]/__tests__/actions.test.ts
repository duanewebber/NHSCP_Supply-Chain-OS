// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: vi.fn() }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    userProfile: { findFirst: vi.fn() },
    userProgrammeAccess: {
      upsert: vi.fn(),
      delete: vi.fn(),
    },
  },
}))
vi.mock('@/lib/audit', () => ({ audit: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

describe('addUserToProgramme', () => {
  beforeEach(() => { vi.resetAllMocks() })

  it('throws if non-admin calls it', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    vi.mocked(requireAdmin).mockRejectedValue(new Error('Forbidden'))

    const { addUserToProgramme } = await import('../actions')
    const fd = new FormData()
    await expect(addUserToProgramme('prog-1', fd)).rejects.toThrow('Forbidden')
  })

  it('returns error when user not found by email', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(requireAdmin).mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
      name: 'Admin',
    } as never)
    vi.mocked(prisma.userProfile.findFirst).mockResolvedValue(null)

    const { addUserToProgramme } = await import('../actions')
    const fd = new FormData()
    fd.set('email', 'nobody@example.com')

    const result = await addUserToProgramme('prog-1', fd)
    expect(result).toMatchObject({ error: expect.stringContaining('not found') })
  })

  it('upserts access row and calls audit on success', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')
    const { audit } = await import('@/lib/audit')

    vi.mocked(requireAdmin).mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
      name: 'Admin',
    } as never)
    vi.mocked(prisma.userProfile.findFirst).mockResolvedValue({
      id: 'user-99',
      email: 'alice@example.com',
      role: 'PROVINCIAL_MANAGER',
      name: 'Alice',
    } as never)
    vi.mocked(prisma.userProgrammeAccess.upsert).mockResolvedValue({} as never)

    const { addUserToProgramme } = await import('../actions')
    const fd = new FormData()
    fd.set('email', 'alice@example.com')

    await addUserToProgramme('prog-1', fd)

    expect(prisma.userProgrammeAccess.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_programmeId: { userId: 'user-99', programmeId: 'prog-1' } },
        create: expect.objectContaining({ userId: 'user-99', programmeId: 'prog-1' }),
        update: {},
      })
    )
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        entityType: 'UserProgrammeAccess',
        userId: 'admin-1',
      })
    )
  })
})

describe('removeUserFromProgramme', () => {
  beforeEach(() => { vi.resetAllMocks() })

  it('throws if non-admin calls it', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    vi.mocked(requireAdmin).mockRejectedValue(new Error('Forbidden'))

    const { removeUserFromProgramme } = await import('../actions')
    await expect(removeUserFromProgramme('prog-1', 'user-1')).rejects.toThrow('Forbidden')
  })

  it('deletes access row and calls audit on success', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')
    const { audit } = await import('@/lib/audit')

    vi.mocked(requireAdmin).mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
      name: 'Admin',
    } as never)
    vi.mocked(prisma.userProgrammeAccess.delete).mockResolvedValue({} as never)

    const { removeUserFromProgramme } = await import('../actions')
    await removeUserFromProgramme('prog-1', 'user-99')

    expect(prisma.userProgrammeAccess.delete).toHaveBeenCalledWith({
      where: { userId_programmeId: { userId: 'user-99', programmeId: 'prog-1' } },
    })
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'DELETE',
        entityType: 'UserProgrammeAccess',
        userId: 'admin-1',
      })
    )
  })
})
