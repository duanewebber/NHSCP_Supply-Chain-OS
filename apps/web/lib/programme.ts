/**
 * Programme context resolution.
 * Reads the active programme for the current authenticated user from UserProgrammeAccess.
 * Import only in Server Components and Server Actions.
 */
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export interface ProgrammeContext {
  programmeId: string
  programmeName: string
  programmeShortName: string | null
}

/**
 * Resolves the active programme for the current authenticated user.
 * Throws a redirect to /login if not authenticated.
 * Throws a redirect to /programmes/select if user has no programme access.
 *
 * Usage (Server Component):
 *   const ctx = await getProgrammeContext()
 *   const orders = await prisma.order.findMany({ where: { programmeId: ctx.programmeId } })
 */
export async function getProgrammeContext(): Promise<ProgrammeContext> {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const access = await prisma.userProgrammeAccess.findFirst({
    where: { userId: user.id, programme: { status: 'ACTIVE' } },
    include: { programme: { select: { id: true, name: true, shortName: true } } },
    orderBy: { createdAt: 'asc' },
  })

  if (!access) redirect('/programmes/select')
  if (!access.programme) redirect('/programmes/select')

  return {
    programmeId: access.programme.id,
    programmeName: access.programme.name,
    programmeShortName: access.programme.shortName,
  }
}
