// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { isTokenValid, isTokenExpired, generateToken, tokenExpiresAt, podTokenExpiresAt } from '../tokens'

describe('isTokenExpired', () => {
  it('returns true when expiresAt is in the past', () => {
    const past = new Date(Date.now() - 1000)
    expect(isTokenExpired(past)).toBe(true)
  })

  it('returns false when expiresAt is in the future', () => {
    const future = new Date(Date.now() + 60_000)
    expect(isTokenExpired(future)).toBe(false)
  })

  it('returns true when expiresAt is exactly now (boundary)', () => {
    // 1ms in the past avoids a race between two Date.now() calls
    const justNow = new Date(Date.now() - 1)
    expect(isTokenExpired(justNow)).toBe(true)
  })
})

describe('isTokenValid', () => {
  it('returns true for unused, unexpired token', () => {
    const token = { used: false, expiresAt: new Date(Date.now() + 60_000) }
    expect(isTokenValid(token)).toBe(true)
  })

  it('returns false for used token', () => {
    const token = { used: true, expiresAt: new Date(Date.now() + 60_000) }
    expect(isTokenValid(token)).toBe(false)
  })

  it('returns false for expired token', () => {
    const token = { used: false, expiresAt: new Date(Date.now() - 1000) }
    expect(isTokenValid(token)).toBe(false)
  })

  it('returns false for used AND expired token', () => {
    const token = { used: true, expiresAt: new Date(Date.now() - 1000) }
    expect(isTokenValid(token)).toBe(false)
  })
})

describe('generateToken', () => {
  it('returns a 64-char hex string', () => {
    const token = generateToken()
    expect(token).toHaveLength(64)
    expect(token).toMatch(/^[0-9a-f]{64}$/)
  })

  it('returns unique values on each call', () => {
    expect(generateToken()).not.toBe(generateToken())
  })
})

describe('tokenExpiresAt', () => {
  it('returns a Date equal to windowClosesAt', () => {
    const closes = new Date('2026-06-01T12:00:00Z')
    expect(tokenExpiresAt(closes).getTime()).toBe(closes.getTime())
  })
})

describe('podTokenExpiresAt', () => {
  it('returns a Date approximately 30 days in the future', () => {
    const before = Date.now()
    const expiry = podTokenExpiresAt()
    const after = Date.now()
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000
    expect(expiry.getTime()).toBeGreaterThanOrEqual(before + thirtyDaysMs)
    expect(expiry.getTime()).toBeLessThanOrEqual(after + thirtyDaysMs)
  })
})
