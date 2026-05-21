import { prisma } from '@/lib/prisma'
import type { AuditAction } from '@prisma/client'

export type AuditParams = {
  userId?: string | null
  userEmail?: string | null
  action: AuditAction
  entityType: string
  entityId: string
  programmeId?: string | null
  before?: unknown
  after?: unknown
  ipAddress?: string | null
  userAgent?: string | null
  notes?: string | null
}

/**
 * Write an immutable PFMA audit log entry.
 * Fire-and-forget — never throws. Audit failures must never break calling code.
 */
export async function audit(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId:      params.userId      ?? null,
        userEmail:   params.userEmail   ?? null,
        action:      params.action,
        entityType:  params.entityType,
        entityId:    params.entityId,
        programmeId: params.programmeId ?? null,
        before:      (params.before ?? undefined) as any,
        after:       (params.after  ?? undefined) as any,
        ipAddress:   params.ipAddress   ?? null,
        userAgent:   params.userAgent   ?? null,
        notes:       params.notes       ?? null,
      },
    })
  } catch (err) {
    console.error('[audit] Failed to write audit log entry:', err)
  }
}
