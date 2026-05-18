'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { audit } from '@/lib/audit'

async function generateGrnNumber(date: Date): Promise<string> {
  const y       = date.getUTCFullYear()
  const m       = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d       = String(date.getUTCDate()).padStart(2, '0')
  const dateStr = `${y}${m}${d}`
  const prefix  = `GRN-${dateStr}-`
  const count   = await prisma.delivery.count({
    where: { grnNumber: { startsWith: prefix } },
  })
  return `${prefix}${String(count + 1).padStart(4, '0')}`
}

export async function confirmDelivery(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const deliveryId = formData.get('deliveryId') as string
  const podSigneeName = (formData.get('podSigneeName') as string)?.trim()
  const podNotes = (formData.get('podNotes') as string) || null

  if (!deliveryId) throw new Error('Delivery ID required')
  if (!podSigneeName) throw new Error('Signee name required')

  const delivery = await prisma.delivery.findUnique({
    where: { id: deliveryId },
    include: { lines: true, order: true },
  })
  if (!delivery) throw new Error('Delivery not found')
  if (delivery.status === 'DELIVERED') throw new Error('Already confirmed')

  // Collect quantityReceived per line from form: received_<lineId>
  const lineUpdates: { id: string; quantityReceived: number }[] = []
  for (const line of delivery.lines) {
    const raw = formData.get(`received_${line.id}`) as string
    const qty = parseInt(raw, 10)
    if (isNaN(qty) || qty < 0) throw new Error(`Invalid quantity for line ${line.id}`)
    lineUpdates.push({ id: line.id, quantityReceived: qty })
  }

  const now = new Date()
  const grnNumber = await generateGrnNumber(now)

  await prisma.$transaction(async (tx) => {
    // Update each delivery line with received quantity
    for (const lu of lineUpdates) {
      await tx.deliveryLine.update({
        where: { id: lu.id },
        data: { quantityReceived: lu.quantityReceived },
      })
    }

    // Mark delivery as DELIVERED with POD fields
    await tx.delivery.update({
      where: { id: deliveryId },
      data: {
        status: 'DELIVERED',
        arrivedAt: now,
        podSigneeName,
        podSignedAt: now,
        podNotes,
        grnNumber,
      },
    })

    // If order exists, check if all its deliveries are now DELIVERED → mark order DELIVERED
    if (delivery.orderId) {
      const allDeliveries = await tx.delivery.findMany({
        where: { orderId: delivery.orderId },
        select: { id: true, status: true },
      })
      const allConfirmed = allDeliveries.every(
        (d) => d.id === deliveryId || d.status === 'DELIVERED'
      )
      if (allConfirmed) {
        await tx.order.update({
          where: { id: delivery.orderId },
          data: { status: 'DELIVERED' },
        })
      }
    }
  })

  await audit({
    action:      'DELIVER',
    entityType:  'Delivery',
    entityId:    deliveryId,
    userId:      user.id,
    programmeId: delivery.programmeId ?? null,
    after:       { status: 'DELIVERED', grnNumber, podSigneeName },
    notes:       `GRN issued: ${grnNumber}`,
  })

  revalidatePath('/deliveries')
  revalidatePath('/orders')
  revalidatePath('/dashboard')
  redirect('/deliveries')
}
