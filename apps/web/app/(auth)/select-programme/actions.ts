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

  // Validate access: SUPER_ADMIN can select any programme; others need an access row
  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
    select: { role: true },
  })

  if (profile?.role !== 'SUPER_ADMIN') {
    const count = await prisma.userProgrammeAccess.count({
      where: { userId: user.id, programmeId },
    })
    if (count === 0) {
      redirect('/select-programme')
    }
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
