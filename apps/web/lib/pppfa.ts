import type { BbbeeLevel } from '@prisma/client'

export const PPPFA_POINTS: Record<BbbeeLevel, number> = {
  LEVEL_1: 20,
  LEVEL_2: 18,
  LEVEL_3: 16,
  LEVEL_4: 12,
  LEVEL_5: 8,
  LEVEL_6: 6,
  LEVEL_7: 4,
  LEVEL_8: 2,
  EME: 20,
  QSE: 20,
  NON_COMPLIANT: 0,
}

/**
 * Return PPPFA preference points for a B-BBEE level.
 * Returns 0 for null/undefined (no level assigned).
 */
export function getPppfaPoints(level: BbbeeLevel | null | undefined): number {
  if (!level) return 0
  return PPPFA_POINTS[level] ?? 0
}
