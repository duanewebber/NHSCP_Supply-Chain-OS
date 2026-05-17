import { prisma } from '@/lib/prisma'
import { sendWhatsApp } from '@/lib/whatsapp'
import type { StockoutUrgency } from '@/lib/whatsapp-parser'

function utcDateString(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}${m}${d}`
}

/**
 * Generate a stockout alert reference number.
 * Format: SO-YYYYMMDD-XXXX (sequence is today's count + 1, zero-padded to 4 digits min)
 */
export function generateReferenceNumber(date: Date, existingCountToday: number): string {
  const seq = String(existingCountToday + 1).padStart(4, '0')
  return `SO-${utcDateString(date)}-${seq}`
}

const ETA_LABEL: Record<StockoutUrgency, string> = {
  CRITICAL: '4 hours',
  URGENT: '24 hours',
  NORMAL: '48 hours',
}

const MANAGER_PREFIX: Record<StockoutUrgency, string> = {
  CRITICAL: '🚨 CRITICAL stockout reported',
  URGENT: '⚠️ URGENT stockout reported',
  NORMAL: '📋 Stockout reported',
}

/**
 * Create a stockout alert from a parsed inbound WhatsApp message.
 * Performs DB fuzzy match for product and facility, writes the record,
 * fires a manager WhatsApp alert, and returns the participant reply string.
 */
export async function createStockoutAlert(
  participantId: string,
  rawMessage: string,
  parsed: { product: string | null; facility: string | null; urgency: StockoutUrgency }
): Promise<string> {
  // DB fuzzy match
  const productRecord = parsed.product
    ? await prisma.product.findFirst({
        where: { name: { contains: parsed.product, mode: 'insensitive' }, active: true },
      })
    : null

  const facilityRecord = parsed.facility
    ? await prisma.healthFacility.findFirst({
        where: { name: { contains: parsed.facility, mode: 'insensitive' }, active: true },
      })
    : null

  // Generate reference number with retry for concurrent requests
  const now = new Date()
  let referenceNumber: string | null = null
  let created = false
  let attempts = 0

  while (!created && attempts < 3) {
    const now2 = new Date()
    const countToday = await prisma.stockoutAlert.count({
      where: { referenceNumber: { startsWith: `SO-${utcDateString(now2)}-` } },
    })
    referenceNumber = generateReferenceNumber(now2, countToday)

    try {
      await prisma.stockoutAlert.create({
        data: {
          referenceNumber,
          participantId,
          productId: productRecord?.id ?? null,
          facilityId: facilityRecord?.id ?? null,
          rawMessage,
          parsedProduct: parsed.product,
          parsedFacility: parsed.facility,
          urgency: parsed.urgency,
          status: 'OPEN',
        },
      })
      console.log(`[stockout] Created alert ref ${referenceNumber}`)
      created = true
    } catch (err: unknown) {
      const isUniqueViolation =
        err instanceof Error && err.message.includes('Unique constraint') ||
        (err as { code?: string })?.code === 'P2002'
      if (isUniqueViolation && attempts < 2) {
        attempts++
        continue
      }
      throw err
    }
  }

  if (!referenceNumber) throw new Error('[stockout] Failed to generate reference number')

  // Build participant reply
  const eta = ETA_LABEL[parsed.urgency]
  let replyText: string

  if (!productRecord && !facilityRecord) {
    // Both parsing failures — use minimal fallback
    replyText = [
      `✅ Stockout logged. Ref: ${referenceNumber}`,
      `We'll review your message shortly.`,
      `Expected response: 48 hours`,
    ].join('\n')
  } else {
    // At least one matched — show what we know
    const lines: string[] = [`✅ Stockout logged. Ref: ${referenceNumber}`]
    if (productRecord) lines.push(`Product: ${productRecord.name}`)
    if (facilityRecord) lines.push(`Facility: ${facilityRecord.name}`)
    lines.push(`Urgency: ${parsed.urgency}`)
    lines.push(`Expected response: ${eta}`)
    lines.push(``)
    lines.push(`Reply HELP for commands.`)
    replyText = lines.join('\n')
  }

  // Manager alert (best-effort, never throws)
  try {
    const programme = await prisma.programme.findFirst({
      where: { status: 'ACTIVE' },
    })
    if (programme?.managerPhone) {
      const participant = await prisma.participant.findUnique({ where: { id: participantId } })
      const managerMsg = [
        MANAGER_PREFIX[parsed.urgency],
        ``,
        `Ref: ${referenceNumber}`,
        `Product: ${productRecord?.name ?? parsed.product ?? 'unknown'}`,
        `Facility: ${facilityRecord?.name ?? parsed.facility ?? 'unknown'}`,
        `Reported by: ${participant?.name ?? 'Unknown participant'}`,
        `Time: ${now.toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', dateStyle: 'medium', timeStyle: 'short' })}`,
        ``,
        `Review at: https://nhscp.co.za/dashboard`,
      ].join('\n')
      await sendWhatsApp(programme.managerPhone, managerMsg)
    } else {
      console.warn('[stockout] No active programme with managerPhone — skipping manager alert')
    }
  } catch (err) {
    console.error('[stockout] Manager alert failed:', err)
  }

  return replyText
}

/**
 * Resolve a stockout alert and notify the participant via WhatsApp.
 */
export async function resolveStockoutAlert(id: string, resolvedBy: string): Promise<void> {
  const alert = await prisma.stockoutAlert.update({
    where: { id },
    data: { status: 'RESOLVED', resolvedAt: new Date(), resolvedBy },
    include: { participant: true },
  })

  const msg = [
    `✅ Ref ${alert.referenceNumber} has been resolved.`,
    `Contact your programme coordinator with any questions.`,
  ].join('\n')

  if (!alert.participant.contactPhone) {
    console.warn(`[stockout] Participant ${alert.participant.id} has no contactPhone — cannot notify of resolution`)
    return
  }
  await sendWhatsApp(alert.participant.contactPhone, msg)
}
