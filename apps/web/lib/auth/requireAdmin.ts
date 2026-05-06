import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export async function requireAdmin() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPER_ADMIN') throw new Error('Unauthorized')
  return profile
}
