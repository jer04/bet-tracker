import { seedData } from '../domain/seed'
import type { AppData } from '../domain/types'
import { loadData, parseAppData, saveData, STORAGE_KEY, type KeyValueStorage, type LoadInfo } from './localData'

/**
 * Holds the app's data in memory and writes every change to storage.
 * Screens read from it and call update(); they never touch storage directly.
 */

export interface StoreState {
  data: AppData
  /** How the data was loaded at startup, e.g. to warn if saved data was unreadable. */
  load: LoadInfo
  /** Set when the last save failed. The change is kept in memory but isn't saved. */
  saveError: string | null
}

export interface Store {
  getState(): StoreState
  update(change: (data: AppData) => AppData): void
  subscribe(listener: () => void): () => void
  /** Re-reads storage, e.g. after another tab saved a change. */
  reload(): void
}

export function createStore(storage: KeyValueStorage): Store {
  let state: StoreState
  try {
    const { data, ...load } = loadData(storage)
    state = { data, load, saveError: null }
  } catch (err) {
    // Storage is unusable (e.g. blocked by the browser). Run in memory and say so.
    state = { data: seedData(), load: { status: 'seeded' }, saveError: errorMessage(err) }
  }
  const listeners = new Set<() => void>()

  const setState = (next: StoreState) => {
    state = next
    listeners.forEach((l) => l())
  }

  return {
    getState: () => state,

    update(change) {
      const next = change(state.data)
      let saveError: string | null = null
      try {
        saveData(storage, next)
      } catch (err) {
        saveError = errorMessage(err)
      }
      setState({ ...state, data: next, saveError })
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    reload() {
      const raw = storage.getItem(STORAGE_KEY)
      const parsed = raw === null ? null : parseAppData(raw)
      if (parsed) setState({ ...state, data: parsed })
    },
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/**
 * Keeps two open tabs from overwriting each other: when another tab saves,
 * this one picks up the change. The browser fires 'storage' only in other tabs.
 */
export function syncAcrossTabs(store: Store): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) store.reload()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}
