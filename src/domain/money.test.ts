import { describe, expect, it } from 'vitest'
import { formatCents, formatSignedCents, parseDollars, splitEvenly } from './money'

describe('formatCents', () => {
  it('formats as $0.00', () => {
    expect(formatCents(0)).toBe('$0.00')
    expect(formatCents(5)).toBe('$0.05')
    expect(formatCents(1234)).toBe('$12.34')
    expect(formatCents(123456789)).toBe('$1,234,567.89')
    expect(formatCents(-500)).toBe('-$5.00')
  })
})

describe('formatSignedCents', () => {
  it('shows + for wins, - for losses, nothing for zero', () => {
    expect(formatSignedCents(42000)).toBe('+$420.00')
    expect(formatSignedCents(-1250)).toBe('-$12.50')
    expect(formatSignedCents(0)).toBe('$0.00')
  })
})

describe('parseDollars', () => {
  it('accepts the ways people type money', () => {
    expect(parseDollars('20')).toBe(2000)
    expect(parseDollars('20.5')).toBe(2050)
    expect(parseDollars('20.05')).toBe(2005)
    expect(parseDollars('20.')).toBe(2000)
    expect(parseDollars('.5')).toBe(50)
    expect(parseDollars('$1,200.00')).toBe(120000)
    expect(parseDollars('  7 ')).toBe(700)
    expect(parseDollars('0')).toBe(0)
  })

  it('avoids float rounding errors', () => {
    // 0.29 * 100 is 28.999999999999996 in floating point
    expect(parseDollars('0.29')).toBe(29)
    expect(parseDollars('1.15')).toBe(115)
  })

  it('rejects anything else', () => {
    for (const bad of ['', '.', '$', 'abc', '-5', '1.234', '1.2.3', '5e2']) {
      expect(parseDollars(bad), bad).toBeNull()
    }
  })
})

describe('splitEvenly', () => {
  it('splits exactly when it divides', () => {
    expect(splitEvenly(900, 3)).toEqual([300, 300, 300])
  })

  it('gives leftover cents to the first share', () => {
    expect(splitEvenly(1000, 3)).toEqual([334, 333, 333])
    expect(splitEvenly(1001, 3)).toEqual([335, 333, 333])
  })

  it('always adds back up to the total', () => {
    for (const [total, ways] of [[1, 3], [9999, 7], [12345, 4]]) {
      expect(splitEvenly(total, ways).reduce((a, b) => a + b, 0)).toBe(total)
    }
  })

  it('returns nothing for zero ways', () => {
    expect(splitEvenly(1000, 0)).toEqual([])
  })
})
