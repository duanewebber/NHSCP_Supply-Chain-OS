'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

const COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export async function selectProgramme(programmeId: string): Promise<void> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  try {
    // Fetch role — user must have a provisioned profile
    const profile = await prisma.userProfile.findUnique({
      where: { id: user.id },
      select: { role: true },
    })

    // No profile = not provisioned; send back to picker
    if (!profile) redirect('/select-programme')

    if (profile.role !== 'SUPER_ADMIN') {
      // Non-admin must have an explicit access row
      const count = await prisma.userProgrammeAccess.count({
        where: { userId: user.id, programmeId },
      })
      if (count === 0) redirect('/select-programme')
    }

    // Verify programme exists and is ACTIVE (guards against SUPER_ADMIN selecting inactive ones)
    const programme = await prisma.programme.findUnique({
      where: { id: programmeId },
      select: { id: true, status: true },
    })
    if (!programme || programme.status !== 'ACTIVE') redirect('/select-programme')
  } catch (err) {
    // redirect() throws a NEXT_REDIRECT — rethrow it; catch everything else
    if (err instanceof Error && err.message === 'NEXT_REDIRECT') throw err
    console.error('[selectProgramme] DB error:', err)
    redirect('/select-programme?error=server')
  }

  cookies().set('nhscp-prog', programmeId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_MAX_AGE,
    secure: process.env.NODE_ENV === 'production',
  })

  redirect('/dashboard')
}
