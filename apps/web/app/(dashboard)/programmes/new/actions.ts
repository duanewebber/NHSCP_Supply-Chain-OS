'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import { audit } from '@/lib/audit'

const VALID_SECTORS = ['HEALTH', 'IT', 'FLEET', 'SECURITY', 'CONSTRUCTION', 'STATIONERY', 'OTHER']
const VALID_STATUSES = ['DRAFT', 'ACTIVE', 'SUSPENDED', 'CLOSED']

export async function createProgramme(formData: FormData): Promise<{ error: string } | void> {
  const admin = await requireAdmin()

  const contractRef = formData.get('contractRef')?.toString().trim() ?? ''
  const name = formData.get('name')?.toString().trim() ?? ''
  const shortName = formData.get('shortName')?.toString().trim() || null
  const sector = formData.get('sector')?.toString() ?? ''
  const status = formData.get('status')?.toString() ?? ''
  const contractStartStr = formData.get('contractStart')?.toString() ?? ''
  const contractEndStr = formData.get('contractEnd')?.toString() ?? ''

  if (!contractRef || !name || !sector || !status || !contractStartStr || !contractEndStr) {
    return { error: 'All required fields must be filled in.' }
  }
  if (!VALID_SECTORS.includes(sector)) {
    return { error: `Invalid sector. Must be one of: ${VALID_SECTORS.join(', ')}` }
  }
  if (!VALID_STATUSES.includes(status)) {
    return { error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` }
  }

  const contractStart = new Date(contractStartStr)
  const contractEnd = new Date(contractEndStr)
  if (isNaN(contractStart.getTime()) || isNaN(contractEnd.getTime())) {
    return { error: 'Invalid date format.' }
  }
  if (contractEnd <= contractStart) {
    return { error: 'Contract end date must be after start date.' }
  }

  const programme = await prisma.programme.create({
    data: { contractRef, name, shortName, sector: sector as import('@prisma/client').ProgrammeSector, status: status as import('@prisma/client').ProgrammeStatus, contractStart, contractEnd },
  })

  await audit({
    action: 'CREATE',
    entityType: 'Programme',
    entityId: programme.id,
    userId: admin.id,
    userEmail: admin.email,
    after: programme,
  })

  revalidatePath('/programmes')
  redirect('/programmes')
}
