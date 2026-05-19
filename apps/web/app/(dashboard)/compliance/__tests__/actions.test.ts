// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock all external deps before importing the module under test
vi.mock('@/lib/auth/requireAdmin', () => ({
  requireAdmin: vi.fn(),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    supplier: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}))
vi.mock('@/lib/audit', () => ({
  audit: vi.fn(),
}))
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

import { updateSupplierCompliance } from '../actions'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

const mockRequireAdmin = vi.mocked(requireAdmin)
const mockFindUnique = vi.mocked(prisma.supplier.findUnique)
const mockUpdate = vi.mocked(prisma.supplier.update)
const mockRevalidate = vi.mocked(revalidatePath)

describe('updateSupplierCompliance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRequireAdmin.mockResolvedValue({ id: 'admin-1', email: 'admin@test.com', role: 'SUPER_ADMIN' } as any)
    mockFindUnique.mockResolvedValue({ csdNumber: null, bbbeeLevel: null, bbbeeExpiryDate: null } as any)
    mockUpdate.mockResolvedValue({} as any)
  })

  it('throws Unauthorized for non-admin', async () => {
    mockRequireAdmin.mockRejectedValue(new Error('Unauthorized'))
    const fd = new FormData()
    await expect(updateSupplierCompliance('sup-1', fd)).rejects.toThrow('Unauthorized')
  })

  it('calls prisma.supplier.update with correct data', async () => {
    const fd = new FormData()
    fd.set('csdNumber', 'MAAA0100001')
    fd.set('bbbeeLevel', 'LEVEL_1')
    fd.set('bbbeeExpiryDate', '2027-12-31')

    await updateSupplierCompliance('sup-1', fd)

    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: 'sup-1' },
      data: {
        csdNumber: 'MAAA0100001',
        bbbeeLevel: 'LEVEL_1',
        bbbeeExpiryDate: new Date('2027-12-31'),
      },
    })
  })

  it('calls revalidatePath("/compliance") on success', async () => {
    const fd = new FormData()
    await updateSupplierCompliance('sup-1', fd)
    expect(mockRevalidate).toHaveBeenCalledWith('/compliance')
  })

  it('calls audit with correct shape', async () => {
    const { audit } = await import('@/lib/audit')
    const mockAudit = vi.mocked(audit)
    const fd = new FormData()
    fd.set('csdNumber', 'MAAA0100001')
    fd.set('bbbeeLevel', 'LEVEL_1')

    await updateSupplierCompliance('sup-1', fd)

    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        entityType: 'Supplier',
        entityId: 'sup-1',
      })
    )
  })
})
