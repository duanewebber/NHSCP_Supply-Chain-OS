'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { generateToken, podTokenExpiresAt } from '@/lib/tokens'
import { sendWhatsApp } from '@/lib/whatsapp'
import { audit } from '@/lib/audit'
import { assignOrderNumber } from '@/lib/orderRef'
import { getProgrammeContext } from '@/lib/programme'

async function requireAdmin() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || profile.role !== 'SUPER_ADMIN') throw new Error('Unauthorized')
  return profile
}

export async function createOrder(formData: FormData) {
  const admin = await requireAdmin()

  const facilityId      = formData.get('facilityId')      as string
  const programmeId     = formData.get('programmeId')      as string
  const requiredByRaw   = formData.get('requiredBy')       as string
  const notes           = (formData.get('notes')           as string) || null
  const fundId          = (formData.get('fundId')          as string) || null
  const orderType       = (formData.get('orderType')       as string) || 'ROUTINE'
  const motivationText  = (formData.get('motivationText')  as string) || null

  if (!facilityId) throw new Error('Facility required')
  if (!programmeId) throw new Error('Programme ID required')
  if ((orderType === 'EMERGENCY' || orderType === 'BUY_OUT') && !motivationText) {
    throw new Error('Motivation text is required for EMERGENCY and BUY_OUT orders')
  }

  // Collect line items: productId_N / quantity_N pairs
  const lines: { productId: string; quantity: number }[] = []
  let i = 0
  while (formData.get(`productId_${i}`)) {
    const productId = formData.get(`productId_${i}`) as string
    const qty = parseInt(formData.get(`quantity_${i}`) as string, 10)
    if (productId && qty > 0) lines.push({ productId, quantity: qty })
    i++
  }
  if (lines.length === 0) throw new Error('Add at least one product line')

  const order = await prisma.order.create({
    data: {
      facilityId,
      programmeId,
      fundId,
      status:         'SUBMITTED',
      submittedAt:    new Date(),
      requiredBy:     requiredByRaw ? new Date(requiredByRaw) : null,
      notes,
      orderType:      orderType as any,
      motivationText,
      lines: {
        create: lines.map((l) => ({
          productId:         l.productId,
          quantityRequested: l.quantity,
        })),
      },
    },
  })

  const orderNumber = await assignOrderNumber(order.id)

  await audit({
    action:      'CREATE',
    entityType:  'Order',
    entityId:    order.id,
    userId:      admin.id,
    programmeId: order.programmeId ?? null,
    after:       { status: order.status, orderType, orderNumber },
    notes:       `Order created and submitted — ${orderNumber}`,
  })

  revalidatePath('/orders')
  redirect(`/orders/${order.id}`)
}

export async function approveOrder(formData: FormData) {
  const admin = await requireAdmin()
  const orderId = formData.get('orderId') as string
  if (!orderId) throw new Error('Order ID required')

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { lines: true },
  })
  if (!order || !['SUBMITTED', 'UNDER_REVIEW'].includes(order.status)) throw new Error('Order cannot be approved in its current state')

  // Approve each line at requested quantity, then allocate in StockLevel
  await prisma.$transaction(async (tx) => {
    // Update order status
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: 'APPROVED',
        approvedAt: new Date(),
        approvedBy: admin.id,
      },
    })

    // Set quantityApproved = quantityRequested on each line
    for (const line of order.lines) {
      await tx.orderLine.update({
        where: { id: line.id },
        data: { quantityApproved: line.quantityRequested, quantityAllocated: 0 },
      })
    }

    // Increment quantityAllocated on matching StockLevel rows (FIFO: earliest received first)
    for (const line of order.lines) {
      const stockRows = await tx.stockLevel.findMany({
        where: { productId: line.productId, warehouseId: { not: null } },
        orderBy: { receivedAt: 'asc' },
      })
      let remaining = line.quantityRequested
      for (const sl of stockRows) {
        if (remaining <= 0) break
        const available = sl.quantityOnHand - sl.quantityAllocated
        const toAllocate = Math.min(available, remaining)
        if (toAllocate <= 0) continue
        await tx.stockLevel.update({
          where: { id: sl.id },
          data: { quantityAllocated: { increment: toAllocate } },
        })
        remaining -= toAllocate
      }
    }
  })

  await audit({
    action:      'APPROVE',
    entityType:  'Order',
    entityId:    orderId,
    userId:      admin.id,
    programmeId: order.programmeId ?? null,
    before:      { status: 'SUBMITTED' },
    after:       { status: 'APPROVED', approvedBy: admin.id },
  })

  revalidatePath('/orders')
  revalidatePath('/inventory')
  redirect(`/orders/${orderId}`)
}

export async function dispatchOrder(formData: FormData) {
  await requireAdmin()
  const orderId = formData.get('orderId') as string
  if (!orderId) throw new Error('Order ID required')

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { lines: { include: { product: true } }, facility: true, participant: true },
  })
  if (!order || order.status !== 'APPROVED') throw new Error('Order not in APPROVED state')

  // Use the active warehouse (Midrand) as dispatch origin
  const warehouse = await prisma.warehouse.findFirst({ where: { active: true } })
  if (!warehouse) throw new Error('No active warehouse')

  const { delivery, podTokenValue } = await prisma.$transaction(async (tx) => {
    // Create delivery
    const del = await tx.delivery.create({
      data: {
        orderId,
        warehouseId: warehouse.id,
        facilityId: order.facilityId,
        programmeId: order.programmeId,
        status: 'DISPATCHED',
        dispatchedAt: new Date(),
        lines: {
          create: await Promise.all(
            order.lines.map(async (line) => {
              const qty = line.quantityApproved ?? line.quantityRequested
              // Find the batch we allocated from (FIFO)
              const sl = await tx.stockLevel.findFirst({
                where: { productId: line.productId, warehouseId: warehouse.id },
                orderBy: { receivedAt: 'asc' },
              })
              return {
                productId: line.productId,
                batchNumber: sl?.batchNumber ?? 'UNKNOWN',
                quantityDispatched: qty,
              }
            })
          ),
        },
      },
    })

    // Update order status
    await tx.order.update({
      where: { id: orderId },
      data: { status: 'DISPATCHED' },
    })

    // Deduct from StockLevel: reduce onHand and clear allocation
    for (const line of order.lines) {
      const qty = line.quantityApproved ?? line.quantityRequested
      const stockRows = await tx.stockLevel.findMany({
        where: { productId: line.productId, warehouseId: warehouse.id },
        orderBy: { receivedAt: 'asc' },
      })
      let remaining = qty
      for (const sl of stockRows) {
        if (remaining <= 0) break
        const toDeduct = Math.min(sl.quantityOnHand, remaining)
        const allocDeduct = Math.min(sl.quantityAllocated, toDeduct)
        await tx.stockLevel.update({
          where: { id: sl.id },
          data: {
            quantityOnHand: { decrement: toDeduct },
            quantityAllocated: { decrement: allocDeduct },
          },
        })
        remaining -= toDeduct
      }
    }

    // Generate POD token and create magic token atomically inside the transaction
    const podTokenVal = generateToken()
    await tx.magicToken.create({
      data: {
        token: podTokenVal,
        type: 'POD',
        participantId: order.participantId ?? undefined,
        deliveryId: del.id,
        expiresAt: podTokenExpiresAt(),
      },
    })

    return { delivery: del, podTokenValue: podTokenVal }
  })

  await audit({
    action:      'DISPATCH',
    entityType:  'Order',
    entityId:    orderId,
    programmeId: order.programmeId ?? null,
    after:       { status: 'DISPATCHED', deliveryId: delivery.id },
  })

  // Send WhatsApp after transaction commits — fire-and-forget (non-fatal if it fails)
  if (order.participant?.contactPhone) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    const podUrl = `${baseUrl}/pod/${podTokenValue}`
    sendWhatsApp(
      order.participant.contactPhone,
      `[NHSCP] Your order ${order.orderRef} has been dispatched. Please confirm receipt here: ${podUrl} — this link expires in 30 days.`
    ).catch((err) => console.error('[dispatch] WhatsApp send failed (non-fatal):', err))
  }

  revalidatePath('/orders')
  revalidatePath('/inventory')
  revalidatePath('/dashboard')
  redirect(`/deliveries/${delivery.id}`)
}
