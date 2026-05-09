'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'
import { sendWhatsApp } from '@/lib/whatsapp'

const VALID_CONDITIONS = ['Good', 'Minor damage', 'Significant damage'] as const
type Condition = typeof VALID_CONDITIONS[number]

export async function submitPod(token: string, formData: FormData) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token },
    include: {
      participant: { select: { name: true, contactPhone: true } },
      delivery: { include: { lines: true } },
    },
  })

  if (!magicToken || magicToken.type !== 'POD') throw new Error('Invalid POD link')
  if (!isTokenValid(magicToken)) throw new Error('This POD link has expired or already been used')
  if (!magicToken.delivery) throw new Error('Delivery not found')

  const signeeName = formData.get('signeeName') as string
  const condition = formData.get('condition') as string
  const quantityReceivedRaw = formData.get('quantityReceived') as string
  const podNotes = (formData.get('podNotes') as string) || null

  if (!signeeName || signeeName.length > 200) throw new Error('Signee name is required (max 200 characters)')
  if (!VALID_CONDITIONS.includes(condition as Condition)) throw new Error('Invalid condition value')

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

    // MVP: Each POD token maps to a single-line delivery. Write quantityReceived to
    // line[0]; multi-line deliveries are not supported in this sprint (see decisions.md).
    if (magicToken.delivery!.lines.length > 0) {
      await tx.deliveryLine.update({
        where: { id: magicToken.delivery!.lines[0].id },
        data: { quantityReceived },
      })
    }
  })

  // Send WhatsApp confirmation to participant (fire-and-forget — non-fatal if it fails)
  const participant = magicToken.participant
  if (participant?.contactPhone) {
    sendWhatsApp(
      participant.contactPhone,
      `[NHSCP] Thank you ${participant.name ?? ''}. Your proof of delivery has been recorded. Receipt confirmed.`
    ).catch((err) => console.error('[pod] WhatsApp send failed (non-fatal):', err))
  }

  revalidatePath('/deliveries')
  revalidatePath('/dashboard')
  redirect(`/pod/${token}/confirmed`)
}
