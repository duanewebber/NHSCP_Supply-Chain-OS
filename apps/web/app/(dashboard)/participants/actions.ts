'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

async function requireAdmin() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPER_ADMIN') throw new Error('Unauthorized')
  return profile
}

export async function createParticipant(formData: FormData) {
  await requireAdmin()

  const name = formData.get('name') as string
  const type = formData.get('type') as 'PROVINCE' | 'DISTRICT'
  const province = formData.get('province') as string
  const contactName = formData.get('contactName') as string
  const contactEmail = (formData.get('contactEmail') as string) || null
  const contactPhone = (formData.get('contactPhone') as string) || null
  const parentId = (formData.get('parentId') as string) || null

  if (!name || !type || !province || !contactName) {
    throw new Error('Name, type, province and contact name are required')
  }

  await prisma.participant.create({
    data: { name, type, province, contactName, contactEmail, contactPhone, parentId },
  })

  revalidatePath('/participants')
  redirect('/participants')
}

export async function toggleParticipant(formData: FormData) {
  await requireAdmin()
  const id = formData.get('id') as string
  const current = await prisma.participant.findUnique({ where: { id }, select: { active: true } })
  if (!current) throw new Error('Participant not found')
  await prisma.participant.update({ where: { id }, data: { active: !current.active } })
  revalidatePath('/participants')
}
