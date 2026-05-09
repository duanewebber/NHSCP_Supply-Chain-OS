'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { generateToken, tokenExpiresAt } from '@/lib/tokens'
import { buildOrderNotificationPayload, notifyParticipantWindowOpen } from '@/lib/notifications'
import { sendWhatsApp } from '@/lib/whatsapp'
import { requireAdmin } from '@/lib/auth/requireAdmin'

export async function createDemandWindow(formData: FormData) {
  const admin = await requireAdmin()

  const declarationId = formData.get('declarationId') as string
  const programmeId = formData.get('programmeId') as string
  const notifyLevel = formData.get('notifyLevel') as 'PROVINCE' | 'DISTRICT' | 'BOTH'
  const closesAtRaw = formData.get('closesAt') as string
  const totalAvailable = parseInt(formData.get('totalAvailable') as string, 10)
  const notes = (formData.get('notes') as string) || null

  if (!declarationId || !programmeId || !notifyLevel || !closesAtRaw || isNaN(totalAvailable)) {
    throw new Error('All fields are required')
  }

  const closesAt = new Date(closesAtRaw)
  if (closesAt <= new Date()) throw new Error('Closing time must be in the future')

  const participantFilter =
    notifyLevel === 'PROVINCE' ? { type: 'PROVINCE' as const } :
    notifyLevel === 'DISTRICT' ? { type: 'DISTRICT' as const } :
    {}

  const participants = await prisma.participant.findMany({
    where: { active: true, ...participantFilter },
  })

  if (participants.length === 0) {
    throw new Error('No active participants found for the selected notify level')
  }

  const declaration = await prisma.supplierStockDeclaration.findUnique({
    where: { id: declarationId },
    include: { product: true },
  })
  if (!declaration) throw new Error('Declaration not found')

  const demandWindow = await prisma.$transaction(async (tx) => {
    const dw = await tx.demandWindow.create({
      data: {
        declarationId,
        programmeId,
        notifyLevel,
        closesAt,
        totalAvailable,
        notes,
        createdBy: admin.id,
      },
    })

    // One token per participant
    await tx.magicToken.createMany({
      data: participants.map(p => ({
        token: generateToken(),
        type: 'ORDER' as const,
        participantId: p.id,
        demandWindowId: dw.id,
        expiresAt: tokenExpiresAt(closesAt),
      })),
    })

    return dw
  })

  // Store advisory allocation amounts for display/reference when approving orders.
  // NOTE: This is a client-computed preview from page-load time. The participant list
  // may have changed between page load and submission. At approval time, re-compute
  // allocation from live participant data — do not treat this as authoritative.
  const allocationJsonRaw = formData.get('allocationJson') as string
  if (allocationJsonRaw) {
    try {
      const parsed = JSON.parse(allocationJsonRaw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        await prisma.demandWindow.update({
          where: { id: demandWindow.id },
          data: {
            notes: [notes, `__ALLOC__${allocationJsonRaw}`].filter(Boolean).join('\n'),
          },
        })
      }
    } catch (e) {
      console.error('[createDemandWindow] malformed allocationJson — skipping storage:', e)
    }
  }

  // Send notifications (fire-and-forget after transaction)
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const tokens = await prisma.magicToken.findMany({
    where: { demandWindowId: demandWindow.id },
    include: { participant: true },
  })

  // Notify each participant independently — inner try/catch ensures one failure
  // does not abort remaining participants.
  await Promise.all(
    tokens.map(async (t) => {
      if (!t.participant) return
      const payload = buildOrderNotificationPayload({
        participantName: t.participant.name,
        productName: declaration.product.name,
        quantityAvailable: totalAvailable,
        closesAt,
        token: t.token,
        baseUrl,
      })
      try {
        // Email via Resend
        await notifyParticipantWindowOpen({ participant: t.participant, payload })
        // WhatsApp via Twilio
        await sendWhatsApp(t.participant.contactPhone, payload.whatsappBody)
      } catch (err) {
        console.error(`[createDemandWindow] notification failed for participant ${t.participant.id}:`, err)
      }
    })
  )

  revalidatePath('/demand-windows')
  redirect(`/demand-windows/${demandWindow.id}`)
}

export async function closeDemandWindow(formData: FormData) {
  await requireAdmin()
  const id = formData.get('id') as string
  await prisma.demandWindow.update({
    where: { id },
    data: { status: 'CLOSED' },
  })
  revalidatePath('/demand-windows')
  revalidatePath(`/demand-windows/${id}`)
}
