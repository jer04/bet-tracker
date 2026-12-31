import type { DateString } from '../domain/types'

/** "2026-12-31" → "Thu, Dec 31, 2026". Read as a calendar date, so it never shifts a day by timezone. */
export function formatDate(date: DateString): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Today's date where the phone is, e.g. "2026-12-31". */
export function todayLocal(now: Date = new Date()): DateString {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
