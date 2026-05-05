'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export async function receiveStock(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || (profile.role !== 'SUPER_ADMIN' && profile.role !== 'WAREHOUSE_OPERATOR')) {
    throw new Error('Unauthorized')
  }

  const declarationId  = formData.get('declarationId') as string
  const warehouseId    = formData.get('warehouseId') as string
  const quantityStr    = formData.get('quantityReceived') as string
  const expiryRaw      = formData.get('expiryDate') as string
  const notes          = (formData.get('notes') as string) || null

  if (!declarationId || !warehouseId || !quantityStr || !expiryRaw) {
    throw new Error('Missing required fields')
  }

  const quantityReceived = parseInt(quantityStr, 10)
  if (isNaN(quantityReceived) || quantityReceived < 1) {
    throw new Error('Invalid quantity')
  }

  const declaration = await prisma.supplierStockDeclaration.findUnique({
    where: { id: declarationId },
  })
  if (!declaration) throw new Error('Declaration not found')

  await prisma.$transaction([
    // Create stock level record at the warehouse
    prisma.stockLevel.create({
      data: {
        productId:         declaration.productId,
        warehouseId,
        batchNumber:       declaration.batchNumber,
        expiryDate:        new Date(expiryRaw),
        quantityOnHand:    quantityReceived,
        quantityAllocated: 0,
      },
    }),
    // Advance declaration to IN_WAREHOUSE
    prisma.supplierStockDeclaration.update({
      where: { id: declarationId },
      data:  { pipelineStatus: 'IN_WAREHOUSE' },
    }),
  ])

  revalidatePath('/inventory')
  revalidatePath('/treasury')
  redirect('/inventory')
}
