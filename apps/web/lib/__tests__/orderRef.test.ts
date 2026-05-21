import { describe, it, expect } from 'vitest'
import { buildOrderNumber } from '../orderRef'

// assignOrderNumber is an integration function (requires live DB) — not unit-tested here.
// buildOrderNumber is a pure function — tested exhaustively.

describe('buildOrderNumber', () => {
  it('formats ORD-{PROVINCE}-{YYYYMM}-{SEQ} correctly', () => {
    const date = new Date('2025-06-15T00:00:00Z')
    expect(buildOrderNumber('KZN', date, 146)).toBe('ORD-KZN-202506-00147')
  })

  it('uppercases province code', () => {
    const date = new Date('2025-01-01T00:00:00Z')
    expect(buildOrderNumber('wc', date, 0)).toBe('ORD-WC-202501-00001')
  })

  it('zero-pads sequence to minimum 5 digits', () => {
    const date = new Date('2026-12-31T00:00:00Z')
    expect(buildOrderNumber('GP', date, 0)).toBe('ORD-GP-202612-00001')
  })

  it('does not truncate sequences over 5 digits', () => {
    const date = new Date('2026-06-01T00:00:00Z')
    expect(buildOrderNumber('EC', date, 99999)).toBe('ORD-EC-202606-100000')
  })

  it('zero-pads single-digit months', () => {
    const date = new Date('2026-03-05T00:00:00Z')
    expect(buildOrderNumber('NC', date, 2)).toBe('ORD-NC-202603-00003')
  })

  it('uses XX for fallback/unknown province code', () => {
    const date = new Date('2026-06-01T00:00:00Z')
    expect(buildOrderNumber('XX', date, 0)).toBe('ORD-XX-202606-00001')
  })

  it('sequence starts at 1 not 0 (count=0 → first order)', () => {
    const date = new Date('2026-06-01T00:00:00Z')
    expect(buildOrderNumber('LP', date, 0)).toBe('ORD-LP-202606-00001')
  })
})
