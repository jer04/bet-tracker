import type { KeyValueStorage } from '../storage/localData'

/**
 * Sync settings for this device. Kept apart from the bet data so the token
 * never ends up in the backup or in an export.
 */

const KEY = 'bet-tracker:sync'

export interface SyncConfig {
  token: string
  gistId: string
  /** The Gist version this device last pulled or pushed. */
  baseVersion: string
  /** True while there are changes on this device that aren't in the backup yet. */
  pending: boolean
  /** ISO time of the last successful sync. */
  lastSyncedAt?: string
}

export function loadConfig(storage: KeyValueStorage): SyncConfig | null {
  try {
    const raw = storage.getItem(KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as SyncConfig
    return typeof c?.token === 'string' && typeof c.gistId === 'string' ? c : null
  } catch {
    return null
  }
}

export function saveConfig(storage: KeyValueStorage & { removeItem?: (k: string) => void }, config: SyncConfig | null): void {
  try {
    if (config) storage.setItem(KEY, JSON.stringify(config))
    else storage.removeItem?.(KEY)
  } catch {
    // If this fails, sync still works for this session; it just won't be remembered.
  }
}
