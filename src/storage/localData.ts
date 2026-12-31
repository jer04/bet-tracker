import { seedData } from '../domain/seed'
import type { AppData } from '../domain/types'

/**
 * Saves and loads AppData in the browser's localStorage.
 *
 * This is the working copy the app reads and writes. Later, Gist sync will
 * treat the Gist as the source of truth and use this as an offline cache.
 */

export const STORAGE_KEY = 'bet-tracker:data'
const CORRUPT_KEY_PREFIX = 'bet-tracker:corrupt:'

/** The subset of the browser Storage API we use, so tests can pass a fake. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

/** How startup went. */
export type LoadInfo =
  | { status: 'loaded' }
  /** Nothing saved yet: starting data was created and saved. */
  | { status: 'seeded' }
  /**
   * Saved data couldn't be read. It was copied to `backupKey` untouched,
   * and the app started fresh rather than lose it by overwriting.
   */
  | { status: 'recovered'; backupKey: string }

export type LoadResult = LoadInfo & { data: AppData }

export function loadData(storage: KeyValueStorage, now: () => Date = () => new Date()): LoadResult {
  const raw = storage.getItem(STORAGE_KEY)

  if (raw === null) {
    const data = seedData()
    saveData(storage, data)
    return { status: 'seeded', data }
  }

  const parsed = parseAppData(raw)
  if (parsed) return { status: 'loaded', data: parsed }

  const backupKey = CORRUPT_KEY_PREFIX + now().toISOString()
  storage.setItem(backupKey, raw)
  const data = seedData()
  saveData(storage, data)
  return { status: 'recovered', data, backupKey }
}

/** Throws if the browser refuses the write (e.g. storage full or disabled). */
export function saveData(storage: KeyValueStorage, data: AppData): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(data))
}

/** Returns AppData if the text is a recognizable saved file, otherwise null. */
export function parseAppData(raw: string): AppData | null {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  return isAppData(value) ? value : null
}

/**
 * A shape check on the top level, not a full validation of every field.
 * Enough to catch empty, truncated or unrelated data before the app uses it.
 */
function isAppData(value: unknown): value is AppData {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    v.version === 1 &&
    Array.isArray(v.activities) &&
    Array.isArray(v.people) &&
    Array.isArray(v.betLabels) &&
    Array.isArray(v.sessions)
  )
}
