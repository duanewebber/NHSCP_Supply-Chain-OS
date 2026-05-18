'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { audit } from '@/lib/audit'
import type { BbbeeLevel } from '@prisma/client'

export async function updateSupplierCompliance(
  supplierId: string,
  formData: FormData,
): Promise<void> {
  const profile = await requireAdmin()

  const csdNumber = (formData.get('csdNumber') as string | null) || null
  const bbbeeLevelRaw = formData.get('bbbeeLevel') as string | null
  const bbbeeLevel = bbbeeLevelRaw ? (bbbeeLevelRaw as BbbeeLevel) : null
  const expiryRaw = formData.get('bbbeeExpiryDate') as string | null
  const bbbeeExpiryDate = expiryRaw ? new Date(expiryRaw) : null

  const before = await prisma.supplier.findUnique({
    where: { id: supplierId },
    select: { csdNumber: true, bbbeeLevel: true, bbbeeExpiryDate: true },
  })

  await prisma.supplier.update({
    where: { id: supplierId },
    data: { csdNumber, bbbeeLevel, bbbeeExpiryDate },
  })

  await audit({
    action: 'UPDATE',
    entityType: 'Supplier',
    entityId: supplierId,
    userId: profile.id,
    userEmail: profile.email ?? null,
    before,
    after: { csdNumber, bbbeeLevel, bbbeeExpiryDate },
    notes: 'Compliance fields updated via /compliance page',
  })

  revalidatePath('/compliance')
}
