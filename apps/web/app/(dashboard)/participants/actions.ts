'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth/requireAdmin'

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
  const result = await prisma.$executeRaw`
    UPDATE "public"."Participant"
    SET "active" = NOT "active", "updatedAt" = NOW()
    WHERE "id" = ${id}
  `
  if (result === 0) throw new Error('Participant not found')
  revalidatePath('/participants')
}
