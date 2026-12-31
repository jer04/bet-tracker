import { describe, expect, it } from 'vitest'
import { niceTicks } from './chartScale'
import { compactDollars } from './format'

describe('compactDollars', () => {
  it('keeps axis labels short', () => {
    expect(compactDollars(0)).toBe('$0')
    expect(compactDollars(2000)).toBe('$20')
    expect(compactDollars(-2050)).toBe('-$21')
    expect(compactDollars(100000)).toBe('$1k')
    expect(compactDollars(-125000)).toBe('-$1.3k')
    expect(compactDollars(2500000)).toBe('$25k')
  })
})

describe('niceTicks', () => {
  it('covers the range with round steps, including zero', () => {
    expect(niceTicks(-2000, 1500)).toEqual([-2000, -1000, 0, 1000, 2000])
    expect(niceTicks(0, 4500)).toEqual([0, 2000, 4000, 6000])
  })

  it('handles a flat line', () => {
    expect(niceTicks(0, 0)).toEqual([-1000, 0, 1000])
  })
})
