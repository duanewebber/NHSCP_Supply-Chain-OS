import { describe, it, expect } from 'vitest'
import { getPppfaPoints, PPPFA_POINTS } from '../pppfa'
import type { BbbeeLevel } from '@prisma/client'

describe('getPppfaPoints', () => {
  it('returns 20 for LEVEL_1', () => {
    expect(getPppfaPoints('LEVEL_1')).toBe(20)
  })
  it('returns 18 for LEVEL_2', () => {
    expect(getPppfaPoints('LEVEL_2')).toBe(18)
  })
  it('returns 16 for LEVEL_3', () => {
    expect(getPppfaPoints('LEVEL_3')).toBe(16)
  })
  it('returns 12 for LEVEL_4', () => {
    expect(getPppfaPoints('LEVEL_4')).toBe(12)
  })
  it('returns 8 for LEVEL_5', () => {
    expect(getPppfaPoints('LEVEL_5')).toBe(8)
  })
  it('returns 6 for LEVEL_6', () => {
    expect(getPppfaPoints('LEVEL_6')).toBe(6)
  })
  it('returns 4 for LEVEL_7', () => {
    expect(getPppfaPoints('LEVEL_7')).toBe(4)
  })
  it('returns 2 for LEVEL_8', () => {
    expect(getPppfaPoints('LEVEL_8')).toBe(2)
  })
  it('returns 20 for EME', () => {
    expect(getPppfaPoints('EME')).toBe(20)
  })
  it('returns 20 for QSE', () => {
    expect(getPppfaPoints('QSE')).toBe(20)
  })
  it('returns 0 for NON_COMPLIANT', () => {
    expect(getPppfaPoints('NON_COMPLIANT')).toBe(0)
  })
  it('returns 0 for null', () => {
    expect(getPppfaPoints(null)).toBe(0)
  })
  it('returns 0 for undefined', () => {
    expect(getPppfaPoints(undefined)).toBe(0)
  })
  it('PPPFA_POINTS map has all 11 BbbeeLevel keys', () => {
    const keys = Object.keys(PPPFA_POINTS)
    expect(keys).toHaveLength(11)
  })
})
