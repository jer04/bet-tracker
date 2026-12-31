import type { Cents } from './types'

/** 1234 → "$12.34", -500 → "-$5.00" */
export function formatCents(cents: Cents): string {
  const sign = cents < 0 ? '-' : ''
  return `${sign}$${formatAbs(cents)}`
}

/** Like formatCents but always shows a sign for non-zero: "+$420.00", "-$5.00", "$0.00". */
export function formatSignedCents(cents: Cents): string {
  if (cents === 0) return '$0.00'
  return `${cents > 0 ? '+' : '-'}$${formatAbs(cents)}`
}

function formatAbs(cents: Cents): string {
  const abs = Math.abs(cents)
  const dollars = Math.floor(abs / 100)
  const rest = String(abs % 100).padStart(2, '0')
  return `${dollars.toLocaleString('en-US')}.${rest}`
}

/**
 * Parses what someone types into a money field: "20", "20.5", "$1,200.00".
 * Returns whole cents, or null if it isn't a valid non-negative amount.
 * Works on the text directly so "0.29" doesn't become 28 cents via float math.
 */
export function parseDollars(input: string): Cents | null {
  const cleaned = input.trim().replace(/^\$/, '').replace(/,/g, '')
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned)
  if (!match || !/\d/.test(cleaned)) return null
  const dollars = Number(match[1] || '0')
  const cents = Number((match[2] ?? '').padEnd(2, '0'))
  return dollars * 100 + cents
}

/**
 * Splits an amount evenly. Leftover cents go to the first in the list,
 * per the spec ("remainder cent → first-listed winner").
 * splitEvenly(1000, 3) → [334, 333, 333]
 */
export function splitEvenly(total: Cents, ways: number): Cents[] {
  if (ways <= 0) return []
  const base = Math.floor(total / ways)
  const remainder = total - base * ways
  return Array.from({ length: ways }, (_, i) => (i === 0 ? base + remainder : base))
}
