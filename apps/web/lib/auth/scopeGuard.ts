import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import type { UserRole } from '@prisma/client'

/** Roles that see all provinces — bypass province scoping entirely. */
const BYPASS_ROLES: UserRole[] = [
  'SUPER_ADMIN',
  'NATIONAL_TREASURY_OBSERVER',
  'NDOH_OBSERVER',
]

/**
 * Assert that the authenticated user has access to data for a given provinceId.
 *
 * - No session        → redirect('/login')
 * - Inactive profile  → redirect('/login')
 * - Bypass roles      → always allowed
 * - Other roles       → user's own provinceId must match
 *
 * @throws Error for cross-province access attempts (do NOT catch — let it propagate as 403)
 */
export async function requireProvinceAccess(provinceId: string): Promise<void> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) { redirect('/login'); return }

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })

  if (!profile || !profile.active) { redirect('/login'); return }

  if (BYPASS_ROLES.includes(profile.role)) return

  if (profile.provinceId !== provinceId) {
    throw new Error(
      `[scopeGuard] Access denied — cross-province: user=${profile.provinceId} target=${provinceId}`
    )
  }
}
