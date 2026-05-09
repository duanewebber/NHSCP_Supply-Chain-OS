// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { calculateAllocation } from '../allocation'

describe('calculateAllocation', () => {
  it('distributes evenly when divisible', () => {
    const result = calculateAllocation(300, ['A', 'B', 'C'])
    expect(result).toEqual([
      { participantId: 'A', allocated: 100 },
      { participantId: 'B', allocated: 100 },
      { participantId: 'C', allocated: 100 },
    ])
  })

  it('distributes remainder one unit at a time, starting from first participant', () => {
    // 10 units / 3 participants = 3 each, remainder 1 → first gets 4
    const result = calculateAllocation(10, ['A', 'B', 'C'])
    expect(result).toEqual([
      { participantId: 'A', allocated: 4 },
      { participantId: 'B', allocated: 3 },
      { participantId: 'C', allocated: 3 },
    ])
  })

  it('handles zero stock by giving everyone 0', () => {
    const result = calculateAllocation(0, ['A', 'B'])
    expect(result).toEqual([
      { participantId: 'A', allocated: 0 },
      { participantId: 'B', allocated: 0 },
    ])
  })

  it('handles single participant getting all stock', () => {
    const result = calculateAllocation(500, ['solo'])
    expect(result).toEqual([{ participantId: 'solo', allocated: 500 }])
  })

  it('throws when participant list is empty', () => {
    expect(() => calculateAllocation(100, [])).toThrow('No participants')
  })

  it('throws for negative totalStock', () => {
    expect(() => calculateAllocation(-1, ['A'])).toThrow('totalStock must be a non-negative integer')
  })

  it('throws for non-integer totalStock', () => {
    expect(() => calculateAllocation(3.7, ['A', 'B'])).toThrow('totalStock must be a non-negative integer')
  })

  it('total allocated always equals totalStock', () => {
    for (const total of [1, 7, 100, 10001]) {
      const participants = ['A', 'B', 'C', 'D', 'E']
      const result = calculateAllocation(total, participants)
      const sum = result.reduce((s, r) => s + r.allocated, 0)
      expect(sum).toBe(total)
    }
  })
})
