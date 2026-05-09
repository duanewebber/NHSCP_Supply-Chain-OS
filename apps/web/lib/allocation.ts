/**
 * Auto-allocation engine.
 * Proportional equitable distribution per PFMA requirements.
 * Each participant receives within 1 unit of every other participant.
 */

export interface AllocationResult {
  participantId: string
  allocated: number
}

/**
 * Calculate equitable stock allocation across participants.
 *
 * Algorithm:
 * 1. base = floor(totalStock / participantCount)
 * 2. remainder = totalStock mod participantCount
 * 3. First `remainder` participants get base + 1; the rest get base
 *
 * @param totalStock  Total units available to distribute
 * @param participantIds  Array of participant IDs (order determines remainder distribution)
 * @returns Array of AllocationResult, one per participant, in same order as input
 */
export function calculateAllocation(
  totalStock: number,
  participantIds: string[]
): AllocationResult[] {
  if (!Number.isInteger(totalStock) || totalStock < 0) {
    throw new Error(`totalStock must be a non-negative integer, got: ${totalStock}`)
  }
  if (participantIds.length === 0) throw new Error('No participants provided')

  const base = Math.floor(totalStock / participantIds.length)
  const remainder = totalStock % participantIds.length

  return participantIds.map((participantId, idx) => ({
    participantId,
    allocated: idx < remainder ? base + 1 : base,
  }))
}
