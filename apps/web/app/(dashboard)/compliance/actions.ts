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

  const VALID_BBBEE_LEVELS = new Set<string>([
    'LEVEL_1','LEVEL_2','LEVEL_3','LEVEL_4','LEVEL_5',
    'LEVEL_6','LEVEL_7','LEVEL_8','EME','QSE','NON_COMPLIANT',
  ])
  if (bbbeeLevelRaw && !VALID_BBBEE_LEVELS.has(bbbeeLevelRaw)) {
    throw new Error(`Invalid bbbeeLevel: ${bbbeeLevelRaw}`)
  }

  const bbbeeLevel = bbbeeLevelRaw ? (bbbeeLevelRaw as BbbeeLevel) : null
  const expiryRaw = formData.get('bbbeeExpiryDate') as string | null
  const bbbeeExpiryDate = expiryRaw ? new Date(`${expiryRaw}T00:00:00.000Z`) : null

  const before = await prisma.supplier.findUnique({
    where: { id: supplierId },
    select: { csdNumber: true, bbbeeLevel: true, bbbeeExpiryDate: true },
  })

  if (!before) throw new Error(`Supplier not found: ${supplierId}`)

  await prisma.supplier.update({
    where: { id: supplierId },
    data: { csdNumber, bbbeeLevel, bbbeeExpiryDate },
  })

  try {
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
  } catch (err) {
    console.error('[compliance] audit write failed:', err)
    // Data was saved — audit failure must not roll back the update
  }

  revalidatePath('/compliance')
}
