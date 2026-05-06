'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'

export async function submitPod(token: string, formData: FormData) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token },
    include: { delivery: { include: { lines: true } } },
  })

  if (!magicToken || magicToken.type !== 'POD') throw new Error('Invalid POD link')
  if (!isTokenValid(magicToken)) throw new Error('This POD link has expired or already been used')
  if (!magicToken.delivery) throw new Error('Delivery not found')

  const signeeName = formData.get('signeeName') as string
  const condition = formData.get('condition') as string
  const quantityReceivedRaw = formData.get('quantityReceived') as string
  const podNotes = (formData.get('podNotes') as string) || null

  if (!signeeName) throw new Error('Signee name is required')

  const quantityReceived = parseInt(quantityReceivedRaw, 10)
  if (isNaN(quantityReceived) || quantityReceived < 0) throw new Error('Enter the quantity received')

  await prisma.$transaction(async (tx) => {
    // Mark token used
    await tx.magicToken.update({
      where: { id: magicToken.id },
      data: { used: true, usedAt: new Date() },
    })

    // Update delivery to DELIVERED
    await tx.delivery.update({
      where: { id: magicToken.deliveryId! },
      data: {
        status: 'DELIVERED',
        podSigneeName: signeeName,
        podSignedAt: new Date(),
        podNotes: `Condition: ${condition}. ${podNotes ?? ''}`.trim(),
      },
    })

    // Update first delivery line with quantity received
    if (magicToken.delivery!.lines.length > 0) {
      await tx.deliveryLine.update({
        where: { id: magicToken.delivery!.lines[0].id },
        data: { quantityReceived },
      })
    }
  })

  revalidatePath('/deliveries')
  redirect(`/pod/${token}/confirmed`)
}
