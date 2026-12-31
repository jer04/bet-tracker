import type { DateString } from '../domain/types'

/** Today's date where the phone is, e.g. "2026-12-31". */
export function todayLocal(now: Date = new Date()): DateString {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
