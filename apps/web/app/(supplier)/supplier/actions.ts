'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getProgrammeId } from '@/lib/programme'

export async function declareStock(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPPLIER_ADMIN' || !profile.supplierId) {
    throw new Error('Unauthorized')
  }

  const productId     = formData.get('productId') as string
  const batchNumber   = formData.get('batchNumber') as string
  const quantityUnits = parseInt(formData.get('quantityUnits') as string, 10)
  const pipelineStatus = formData.get('pipelineStatus') as string
  const sabsReportRef = (formData.get('sabsReportRef') as string) || null
  const estimatedArrivalRaw = formData.get('estimatedArrival') as string

  if (!productId || !batchNumber || !quantityUnits || !pipelineStatus) {
    throw new Error('Missing required fields')
  }

  const programmeId = getProgrammeId()

  // Verify product is on supplier's contract for this programme
  const contractLine = await prisma.contractLine.findFirst({
    where: { supplierId: profile.supplierId, productId, programmeId },
  })
  if (!contractLine) throw new Error('Product not on your contract')

  await prisma.supplierStockDeclaration.create({
    data: {
      supplierId:       profile.supplierId,
      productId,
      programmeId,
      batchNumber,
      quantityUnits,
      pipelineStatus:   pipelineStatus as any,
      sabsReportRef,
      estimatedArrival: estimatedArrivalRaw ? new Date(estimatedArrivalRaw) : null,
    },
  })

  revalidatePath('/supplier')
  redirect('/supplier')
}
