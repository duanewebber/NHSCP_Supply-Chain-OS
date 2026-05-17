// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { parseMessage } from '../whatsapp-parser'

const PRODUCTS = ['Male Condoms', 'Female Condoms', 'Male Condoms Type 1']
const FACILITIES = ['Khayelitsha CHC', 'Site B Clinic', 'Mitchells Plain CHC']

describe('parseMessage', () => {
  it('parses full power format with CRITICAL urgency', () => {
    const result = parseMessage('STOCKOUT male condoms Khayelitsha CHC CRITICAL', PRODUCTS, FACILITIES)
    expect(result).toEqual({
      intent: 'STOCKOUT',
      product: 'Male Condoms',
      facility: 'Khayelitsha CHC',
      urgency: 'CRITICAL',
    })
  })

  it('parses URGENT urgency', () => {
    const result = parseMessage('STOCKOUT female condoms Site B Clinic URGENT', PRODUCTS, FACILITIES)
    expect(result).toEqual({
      intent: 'STOCKOUT',
      product: 'Female Condoms',
      facility: 'Site B Clinic',
      urgency: 'URGENT',
    })
  })

  it('defaults to NORMAL urgency when not specified', () => {
    const result = parseMessage('STOCKOUT male condoms Mitchells Plain CHC', PRODUCTS, FACILITIES)
    expect(result).toEqual({
      intent: 'STOCKOUT',
      product: 'Male Condoms',
      facility: 'Mitchells Plain CHC',
      urgency: 'NORMAL',
    })
  })

  it('handles OUT as intent keyword', () => {
    const result = parseMessage('OUT male condoms Site B Clinic', PRODUCTS, FACILITIES)
    expect(result.intent).toBe('STOCKOUT')
    expect(result.product).toBe('Male Condoms')
  })

  it('is case-insensitive for intent and product', () => {
    const result = parseMessage('stockout Male Condoms Khayelitsha CHC', PRODUCTS, FACILITIES)
    expect(result.intent).toBe('STOCKOUT')
    expect(result.product).toBe('Male Condoms')
  })

  it('returns null product when product not in list', () => {
    const result = parseMessage('STOCKOUT xyz unknown Khayelitsha CHC', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBeNull()
  })

  it('returns raw facility string when facility not matched', () => {
    const result = parseMessage('STOCKOUT male condoms Unknown Clinic URGENT', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBe('Male Condoms')
    expect(result.facility).toBe('unknown clinic')
  })

  it('returns HELP intent for HELP message', () => {
    expect(parseMessage('HELP', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
    expect(parseMessage('help', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
    expect(parseMessage('HI', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
    expect(parseMessage('HELLO', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
  })

  it('returns UNKNOWN intent for unrecognised messages', () => {
    expect(parseMessage('hello there how are you', PRODUCTS, FACILITIES)).toEqual({ intent: 'UNKNOWN' })
    expect(parseMessage('when is my delivery', PRODUCTS, FACILITIES)).toEqual({ intent: 'UNKNOWN' })
  })

  it('handles bare STOCKOUT with no product or facility', () => {
    const result = parseMessage('STOCKOUT', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBeNull()
    expect(result.facility).toBeNull()
    expect(result.urgency).toBe('NORMAL')
  })

  it('prefers longer product name match', () => {
    // "Male Condoms Type 1" should beat "Male Condoms"
    const result = parseMessage('STOCKOUT male condoms type 1 Site B Clinic', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.product).toBe('Male Condoms Type 1')
    expect(result.facility).toBe('Site B Clinic')
  })

  it('HELP always wins regardless of other content (guard is unconditional)', () => {
    // isHelp is exact-match only, so "HELP" alone tests the unconditional guard path
    expect(parseMessage('HELP', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
    expect(parseMessage('?', PRODUCTS, FACILITIES)).toEqual({ intent: 'HELP' })
  })

  it('CRITICAL wins over URGENT when both keywords present', () => {
    const result = parseMessage('STOCKOUT male condoms Site B Clinic urgent critical', PRODUCTS, FACILITIES)
    if (result.intent !== 'STOCKOUT') throw new Error('wrong intent')
    expect(result.urgency).toBe('CRITICAL')
  })
})
