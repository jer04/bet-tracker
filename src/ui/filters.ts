import { useSyncExternalStore } from 'react'
import type { SessionFilter } from '../domain/stats'

/**
 * The activity and date filters, shared by Sessions and the Leaderboard so
 * switching tabs keeps what you picked. Kept in memory: resets to
 * "All / All time" when the app restarts.
 */

let current: SessionFilter = { range: { kind: 'all' } }
const listeners = new Set<() => void>()

export function setFilter(next: SessionFilter): void {
  current = next
  listeners.forEach((l) => l())
}

export function useFilter(): SessionFilter {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

export function isFiltered(filter: SessionFilter): boolean {
  return Boolean(filter.activityId) || filter.range.kind !== 'all'
}
