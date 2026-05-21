'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getProgrammeId } from '@/lib/programme'

async function requireAdmin() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPER_ADMIN') throw new Error('Unauthorized')
  return profile
}

export async function createFund(formData: FormData) {
  await requireAdmin()

  const donorName       = (formData.get('donorName') as string)?.trim()
  const fundRef         = (formData.get('fundRef') as string)?.trim()
  const grantRef        = (formData.get('grantRef') as string)?.trim() || null
  const currency        = (formData.get('currency') as string) || 'USD'
  const amountStr       = formData.get('amountCommitted') as string
  const startDateRaw    = formData.get('startDate') as string
  const endDateRaw      = formData.get('endDate') as string
  const notes           = (formData.get('notes') as string)?.trim() || null

  if (!donorName || !fundRef || !amountStr) throw new Error('Missing required fields')

  const amountCommitted = parseFloat(amountStr)
  if (isNaN(amountCommitted) || amountCommitted <= 0) throw new Error('Invalid amount')

  const programmeId = getProgrammeId()

  const fund = await prisma.fund.create({
    data: {
      fundRef,
      donorName,
      grantRef,
      currency,
      amountCommitted,
      startDate: startDateRaw ? new Date(startDateRaw) : null,
      endDate:   endDateRaw   ? new Date(endDateRaw)   : null,
      notes,
      programmeId,
    },
  })

  revalidatePath('/funds')
  redirect(`/funds/${fund.id}`)
}
