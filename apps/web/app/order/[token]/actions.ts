'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'

export async function submitOrder(token: string, formData: FormData) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token },
    include: {
      demandWindow: {
        include: {
          declaration: { include: { product: true } },
        },
      },
      participant: true,
    },
  })

  if (!magicToken) throw new Error('Invalid link')
  if (magicToken.type !== 'ORDER') throw new Error('Invalid link')
  if (!isTokenValid(magicToken)) throw new Error('This ordering link has expired or already been used')
  if (!magicToken.demandWindow || magicToken.demandWindow.status !== 'OPEN') {
    throw new Error('This ordering window is closed')
  }
  if (new Date(magicToken.demandWindow.closesAt) <= new Date()) {
    throw new Error('This ordering window has passed its deadline')
  }

  const quantityRaw = formData.get('quantity') as string
  const notesRaw = formData.get('notes') as string
  const notes = notesRaw && notesRaw.length <= 1000 ? notesRaw : null
  const quantity = parseInt(quantityRaw, 10)

  if (isNaN(quantity) || quantity <= 0) throw new Error('Enter a valid quantity')
  if (quantity > magicToken.demandWindow.totalAvailable) {
    throw new Error(`Maximum available is ${magicToken.demandWindow.totalAvailable.toLocaleString()} units`)
  }

  const productId = magicToken.demandWindow.declaration.productId

  const order = await prisma.$transaction(async (tx) => {
    // Mark token used
    await tx.magicToken.update({
      where: { id: magicToken.id },
      data: { used: true, usedAt: new Date() },
    })

    // Create order (no facilityId — this is a participant order)
    const newOrder = await tx.order.create({
      data: {
        status: 'SUBMITTED',
        submittedAt: new Date(),
        participantId: magicToken.participantId,
        programmeId: magicToken.demandWindow!.programmeId,
        magicTokenId: magicToken.id,
        notes,
        lines: {
          create: [{ productId, quantityRequested: quantity }],
        },
      },
    })

    return newOrder
  })

  // Revalidate admin views so response rate updates immediately
  revalidatePath('/demand-windows')
  revalidatePath('/orders')
  revalidatePath('/dashboard')

  redirect(`/order/${token}/confirmed?ref=${order.orderRef}`)
}
