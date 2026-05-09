// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { normaliseSaPhone } from '../whatsapp'

describe('normaliseSaPhone', () => {
  it('leaves E.164 numbers unchanged', () => {
    expect(normaliseSaPhone('+27821234567')).toBe('+27821234567')
  })

  it('converts 0821234567 to +27821234567', () => {
    expect(normaliseSaPhone('0821234567')).toBe('+27821234567')
  })

  it('strips spaces and dashes', () => {
    expect(normaliseSaPhone('082 123 4567')).toBe('+27821234567')
  })

  it('returns null for empty string', () => {
    expect(normaliseSaPhone('')).toBeNull()
  })

  it('returns null for null input', () => {
    expect(normaliseSaPhone(null)).toBeNull()
  })

  it('returns null for malformed international number', () => {
    expect(normaliseSaPhone('+not-a-number')).toBeNull()
  })
})
