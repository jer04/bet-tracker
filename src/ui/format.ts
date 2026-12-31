/** Text color for a win, loss or break-even amount. */
export function netColor(net: number): string {
  if (net > 0) return 'text-accent'
  if (net < 0) return 'text-red-600 dark:text-red-400'
  return 'text-ink-muted'
}

/** Short dollar amounts for chart axes: 2000 → "$20", -125000 → "-$1.3k", 0 → "$0". */
export function compactDollars(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const dollars = Math.abs(cents) / 100
  if (dollars >= 1000) return `${sign}$${(dollars / 1000).toFixed(dollars >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`
  return `${sign}$${Math.round(dollars)}`
}
