import { prisma } from '@/lib/prisma'

/**
 * Build a human-readable order number string.
 * Format: ORD-{PROVINCE}-{YYYYMM}-{SEQUENCE}
 * Examples: ORD-KZN-202506-00147  |  ORD-GP-202601-00001
 *
 * @param provinceCode   Province code (uppercased). Pass 'XX' for unknown.
 * @param date           Reference date — uses UTC year and month.
 * @param countThisMonth Existing order count for this province+month (new sequence = count + 1).
 */
export function buildOrderNumber(
  provinceCode: string,
  date: Date,
  countThisMonth: number
): string {
  const y   = date.getUTCFullYear()
  const m   = String(date.getUTCMonth() + 1).padStart(2, '0')
  const seq = String(countThisMonth + 1).padStart(5, '0')
  return `ORD-${provinceCode.toUpperCase()}-${y}${m}-${seq}`
}

/**
 * Assign a unique human-readable orderNumber to an existing Order record.
 * Resolves province code via: facilityId → district → province.
 * Falls back to 'XX' for participant-only orders with no facilityId.
 * Idempotent — returns existing orderNumber immediately if already assigned.
 * Retries up to 3 times on unique constraint collision (concurrent submissions).
 */
export async function assignOrderNumber(orderId: string): Promise<string> {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: {
      facility: {
        include: { district: { include: { province: true } } },
      },
    },
  })

  if (order.orderNumber) return order.orderNumber

  const provinceCode = order.facility?.district?.province?.code ?? 'XX'
  const now = new Date()

  for (let attempt = 0; attempt < 3; attempt++) {
    const y      = now.getUTCFullYear()
    const m      = String(now.getUTCMonth() + 1).padStart(2, '0')
    const prefix = `ORD-${provinceCode.toUpperCase()}-${y}${m}-`

    const countThisMonth = await prisma.order.count({
      where: { orderNumber: { startsWith: prefix } },
    })

    const orderNumber = buildOrderNumber(provinceCode, now, countThisMonth)

    try {
      await prisma.order.update({
        where: { id: orderId },
        data:  { orderNumber },
      })
      return orderNumber
    } catch (err: unknown) {
      const isUnique =
        (err instanceof Error && err.message.includes('Unique constraint')) ||
        (err as { code?: string })?.code === 'P2002'
      if (isUnique && attempt < 2) continue
      throw err
    }
  }

  throw new Error('[orderRef] Failed to assign order number after 3 attempts')
}
