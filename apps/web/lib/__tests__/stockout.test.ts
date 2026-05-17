// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { generateReferenceNumber } from '../stockout'

describe('generateReferenceNumber', () => {
  it('formats reference as SO-YYYYMMDD-XXXX', () => {
    const date = new Date('2026-05-17T10:00:00Z')
    expect(generateReferenceNumber(date, 0)).toBe('SO-20260517-0001')
  })

  it('increments sequence based on existing count', () => {
    const date = new Date('2026-05-17T10:00:00Z')
    expect(generateReferenceNumber(date, 5)).toBe('SO-20260517-0006')
  })

  it('zero-pads sequence to 4 digits', () => {
    const date = new Date('2026-01-01T00:00:00Z')
    expect(generateReferenceNumber(date, 0)).toBe('SO-20260101-0001')
  })

  it('handles sequence above 9999 without truncating', () => {
    const date = new Date('2026-05-17T10:00:00Z')
    expect(generateReferenceNumber(date, 9999)).toBe('SO-20260517-10000')
  })

  it('pads single-digit month and day', () => {
    const date = new Date('2026-03-05T10:00:00Z')
    expect(generateReferenceNumber(date, 2)).toBe('SO-20260305-0003')
  })
})
