import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    auditLog: {
      create: vi.fn(),
    },
  },
}))

import { audit } from '../audit'
import { prisma } from '@/lib/prisma'

describe('audit', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates an audit log entry with required fields', async () => {
    vi.mocked(prisma.auditLog.create).mockResolvedValue({} as any)

    await audit({
      action: 'CREATE',
      entityType: 'Order',
      entityId: 'ord_123',
      userId: 'user_abc',
      userEmail: 'test@example.com',
    })

    expect(prisma.auditLog.create).toHaveBeenCalledOnce()
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'CREATE',
        entityType: 'Order',
        entityId: 'ord_123',
        userId: 'user_abc',
        userEmail: 'test@example.com',
      }),
    })
  })

  it('never throws when prisma create fails', async () => {
    vi.mocked(prisma.auditLog.create).mockRejectedValue(new Error('DB connection lost'))

    await expect(
      audit({ action: 'UPDATE', entityType: 'Order', entityId: 'ord_123' })
    ).resolves.toBeUndefined()
  })

  it('writes null for omitted optional fields', async () => {
    vi.mocked(prisma.auditLog.create).mockResolvedValue({} as any)

    await audit({ action: 'DELETE', entityType: 'Fund', entityId: 'fund_456' })

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: null,
        userEmail: null,
        programmeId: null,
        ipAddress: null,
        userAgent: null,
        notes: null,
      }),
    })
  })

  it('passes before/after snapshots through to the record', async () => {
    vi.mocked(prisma.auditLog.create).mockResolvedValue({} as any)

    await audit({
      action: 'UPDATE',
      entityType: 'Order',
      entityId: 'ord_789',
      before: { status: 'DRAFT' },
      after: { status: 'SUBMITTED' },
    })

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        before: { status: 'DRAFT' },
        after: { status: 'SUBMITTED' },
      }),
    })
  })
})
