/**
 * Programme context resolution.
 * Reads the active programme ID from the nhscp-prog cookie (set by middleware).
 * Import only in Server Components and Server Actions.
 */
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'

export interface ProgrammeContext {
  programmeId: string
  programmeName: string
  programmeShortName: string | null
  programmeContractRef: string
}

/**
 * Resolves the active programme from the nhscp-prog cookie.
 * The middleware guarantees the user is authenticated before this runs,
 * so no Supabase auth check is needed here.
 *
 * Redirects to /select-programme if:
 *   - the nhscp-prog cookie is absent
 *   - the programme ID in the cookie does not match an existing programme
 *
 * Usage (Server Component):
 *   const ctx = await getProgrammeContext()
 *   const orders = await prisma.order.findMany({ where: { programmeId: ctx.programmeId } })
 */
export async function getProgrammeContext(): Promise<ProgrammeContext> {
  const cookieStore = cookies()
  const programmeId = cookieStore.get('nhscp-prog')?.value

  if (!programmeId) redirect('/select-programme')

  const programme = await prisma.programme.findUnique({
    where: { id: programmeId },
    select: { id: true, name: true, shortName: true, contractRef: true },
  })

  if (!programme) redirect('/select-programme')

  return {
    programmeId: programme.id,
    programmeName: programme.name,
    programmeShortName: programme.shortName,
    programmeContractRef: programme.contractRef,
  }
}
