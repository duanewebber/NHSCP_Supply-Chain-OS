'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

async function getUser() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return user
}

export async function logConsumption(formData: FormData) {
  const user = await getUser()

  const facilityId  = formData.get('facilityId') as string
  const productId   = formData.get('productId') as string
  const periodYear  = parseInt(formData.get('periodYear') as string, 10)
  const periodMonth = parseInt(formData.get('periodMonth') as string, 10)
  const qty         = parseInt(formData.get('quantityConsumed') as string, 10)
  const notes       = (formData.get('notes') as string)?.trim() || null

  if (!facilityId || !productId || isNaN(periodYear) || isNaN(periodMonth) || isNaN(qty) || qty < 0) {
    throw new Error('Missing or invalid fields')
  }

  await prisma.consumptionLog.upsert({
    where: {
      facilityId_productId_periodYear_periodMonth: {
        facilityId,
        productId,
        periodYear,
        periodMonth,
      },
    },
    create: {
      facilityId,
      productId,
      periodYear,
      periodMonth,
      quantityConsumed: qty,
      notes,
      recordedBy: user.id,
    },
    update: {
      quantityConsumed: qty,
      notes,
      recordedBy: user.id,
    },
  })

  revalidatePath('/consumption')
  redirect('/consumption')
}
