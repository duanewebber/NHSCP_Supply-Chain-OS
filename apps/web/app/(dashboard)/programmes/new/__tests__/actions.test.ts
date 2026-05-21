// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: vi.fn() }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    programme: { create: vi.fn() },
  },
}))
vi.mock('@/lib/audit', () => ({ audit: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

describe('createProgramme', () => {
  beforeEach(() => { vi.resetAllMocks() })

  it('throws if non-admin calls it', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    vi.mocked(requireAdmin).mockRejectedValue(new Error('Forbidden'))

    const { createProgramme } = await import('../actions')
    const fd = new FormData()
    await expect(createProgramme(fd)).rejects.toThrow('Forbidden')
  })

  it('creates programme and calls audit on valid input', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    const { prisma } = await import('@/lib/prisma')
    const { audit } = await import('@/lib/audit')
    const { redirect } = await import('next/navigation')

    vi.mocked(requireAdmin).mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
      name: 'Admin',
    } as never)
    vi.mocked(prisma.programme.create).mockResolvedValue({ id: 'clxxxx' } as never)

    const { createProgramme } = await import('../actions')
    const fd = new FormData()
    fd.set('contractRef', 'NACOSA-ARV-2025')
    fd.set('name', 'NACOSA ARV Programme')
    fd.set('sector', 'HEALTH')
    fd.set('status', 'DRAFT')
    fd.set('contractStart', '2025-01-01')
    fd.set('contractEnd', '2025-12-31')

    await createProgramme(fd)

    expect(prisma.programme.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          contractRef: 'NACOSA-ARV-2025',
          name: 'NACOSA ARV Programme',
          sector: 'HEALTH',
          status: 'DRAFT',
        }),
      })
    )
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        entityType: 'Programme',
        userId: 'admin-1',
      })
    )
    expect(redirect).toHaveBeenCalledWith('/programmes')
  })

  it('returns validation error for missing required fields', async () => {
    const { requireAdmin } = await import('@/lib/auth/requireAdmin')
    vi.mocked(requireAdmin).mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
      name: 'Admin',
    } as never)

    const { createProgramme } = await import('../actions')
    const fd = new FormData() // empty — missing all required fields

    const result = await createProgramme(fd)
    expect(result).toMatchObject({ error: expect.any(String) })
  })
})
