/**
 * Programme context — reads active programme from request header injected by middleware.
 * Import only in Server Components and Server Actions.
 */
import { cache } from 'react'
import { headers } from 'next/headers'
import { prisma } from '@/lib/prisma'
import type { Programme } from '@prisma/client'

// ─── New header-based API ────────────────────────────────────────────────────

/**
 * Read the active programmeId from the X-Programme-Id request header.
 * Call only from Server Components and Server Actions (after middleware runs).
 * Throws if the header is missing — should never happen post-middleware.
 */
export function getProgrammeId(): string {
  const id = headers().get('X-Programme-Id')
  if (!id) throw new Error('X-Programme-Id header missing — middleware did not run')
  return id
}

/**
 * Return full Programme record for display (name, shortName, contractRef).
 * Cached per-request via React cache() — safe to call multiple times.
 */
export const getProgramme = cache(async (): Promise<Programme> => {
  const id = getProgrammeId()
  return prisma.programme.findUniqueOrThrow({ where: { id } })
})

// ─── Deprecated compat shim ──────────────────────────────────────────────────

/** @deprecated Use getProgrammeId() instead. Will be removed in Sprint 10. */
export interface ProgrammeContext {
  programmeId: string
  programmeName: string
  programmeShortName: string | null
}

/**
 * @deprecated Use getProgrammeId() + getProgramme() instead.
 * Kept for backward compatibility — callers still use old DB-query pattern.
 * Will be removed in Sprint 10.
 */
export async function getProgrammeContext(): Promise<ProgrammeContext> {
  const programme = await getProgramme()
  return {
    programmeId: programme.id,
    programmeName: programme.name,
    programmeShortName: programme.shortName,
  }
}
