/** Text color for a win, loss or break-even amount. */
export function netColor(net: number): string {
  if (net > 0) return 'text-accent'
  if (net < 0) return 'text-red-600 dark:text-red-400'
  return 'text-ink-muted'
}
