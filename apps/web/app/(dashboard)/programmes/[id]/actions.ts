'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import { audit } from '@/lib/audit'

export async function addUserToProgramme(
  programmeId: string,
  formData: FormData
): Promise<{ error: string } | void> {
  const admin = await requireAdmin()
  const email = formData.get('email')?.toString().trim() ?? ''
  if (!email) return { error: 'Email is required.' }

  const user = await prisma.userProfile.findFirst({ where: { email } })
  if (!user) return { error: `User with email "${email}" not found.` }

  await prisma.userProgrammeAccess.upsert({
    where: { userId_programmeId: { userId: user.id, programmeId } },
    create: { userId: user.id, programmeId, role: user.role },
    update: {},
  })

  await audit({
    action: 'CREATE',
    entityType: 'UserProgrammeAccess',
    entityId: `${user.id}:${programmeId}`,
    userId: admin.id,
    userEmail: admin.email,
    after: { userId: user.id, programmeId },
  })

  revalidatePath(`/programmes/${programmeId}`)
}

export async function removeUserFromProgramme(
  programmeId: string,
  userId: string
): Promise<void> {
  const admin = await requireAdmin()

  await prisma.userProgrammeAccess.delete({
    where: { userId_programmeId: { userId, programmeId } },
  })

  await audit({
    action: 'DELETE',
    entityType: 'UserProgrammeAccess',
    entityId: `${userId}:${programmeId}`,
    userId: admin.id,
    userEmail: admin.email,
    before: { userId, programmeId },
  })

  revalidatePath(`/programmes/${programmeId}`)
}
