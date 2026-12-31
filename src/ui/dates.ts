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

/** "just now", "5 min ago", "3 hr ago", or a date for anything older than a day. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`
  return formatDate(todayLocal(new Date(iso)))
}

/** Today's date where the phone is, e.g. "2026-12-31". */
export function todayLocal(now: Date = new Date()): DateString {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
