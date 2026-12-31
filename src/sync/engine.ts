import type { AppData } from '../domain/types'
import type { KeyValueStorage } from '../storage/localData'
import type { Store } from '../storage/store'
import { GistError, type GistApi } from './gistApi'
import { loadConfig, saveConfig, type SyncConfig } from './syncConfig'

/**
 * Keeps this device's data and the Gist backup in step.
 *
 *  - On open (and when the app comes back online or to the foreground): pull.
 *    If the backup changed elsewhere and this device has nothing unsynced,
 *    the backup replaces local data.
 *  - On every local change: mark it unsynced and push shortly after.
 *    Offline, it waits and retries when the connection returns.
 *  - If the backup changed elsewhere AND this device has unsynced changes,
 *    nothing is overwritten: the user chooses which copy to keep.
 */

export type SyncStatus =
  | { kind: 'off' }
  | { kind: 'syncing' }
  | { kind: 'synced' }
  /** Couldn't reach GitHub. Unsynced changes (if any) will go up when it can. */
  | { kind: 'offline' }
  | { kind: 'error'; message: string }
  /**
   * Both this device and the backup have changes the other doesn't.
   * `remote` is null if the backup file is missing or unreadable.
   */
  | { kind: 'conflict'; remote: AppData | null; remoteVersion: string; firstConnect: boolean }

export interface SyncState {
  status: SyncStatus
  gistId?: string
  lastSyncedAt?: string
  pending: boolean
}

type RemovableStorage = KeyValueStorage & { removeItem?: (key: string) => void }

export interface SyncDeps {
  store: Store
  storage: RemovableStorage
  makeApi: (token: string) => GistApi
  now?: () => Date
  /** How long to wait after a change before pushing, so a burst of edits is one upload. */
  debounceMs?: number
}

export function createSyncEngine({ store, storage, makeApi, now = () => new Date(), debounceMs = 1500 }: SyncDeps) {
  let status: SyncStatus = loadConfig(storage) ? { kind: 'synced' } : { kind: 'off' }
  let state = snapshotState()
  const listeners = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | null = null
  let again = false
  let unsubscribe: (() => void) | undefined

  function snapshotState(): SyncState {
    const c = loadConfig(storage)
    return { status, gistId: c?.gistId, lastSyncedAt: c?.lastSyncedAt, pending: c?.pending ?? false }
  }
  function emit(next?: SyncStatus) {
    if (next) status = next
    state = snapshotState()
    listeners.forEach((l) => l())
  }
  function updateConfig(change: Partial<SyncConfig>) {
    const c = loadConfig(storage)
    if (c) saveConfig(storage, { ...c, ...change })
  }
  const stamp = () => now().toISOString()

  function fail(err: unknown) {
    if (err instanceof GistError && err.kind === 'offline') emit({ kind: 'offline' })
    else emit({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
  }

  async function syncOnce() {
    const config = loadConfig(storage)
    if (!config) return emit({ kind: 'off' })
    if (status.kind === 'conflict') return // waiting for the user to choose
    emit({ kind: 'syncing' })
    try {
      const api = makeApi(config.token)
      const remote = await api.read(config.gistId)
      const latest = loadConfig(storage)
      if (!latest) return emit({ kind: 'off' }) // disconnected meanwhile

      if (remote.version === latest.baseVersion) {
        if (latest.pending) {
          const pushed = store.getState().data
          const written = await api.write(latest.gistId, pushed)
          // Anything changed while uploading still needs to go up.
          const changedMeanwhile = store.getState().data !== pushed
          updateConfig({ baseVersion: written.version, pending: changedMeanwhile, lastSyncedAt: stamp() })
          if (changedMeanwhile) again = true
        } else {
          updateConfig({ lastSyncedAt: stamp() })
        }
        return emit({ kind: 'synced' })
      }

      // The backup changed somewhere else.
      if (!latest.pending && remote.data) {
        store.update(() => remote.data!, 'remote')
        updateConfig({ baseVersion: remote.version, lastSyncedAt: stamp() })
        return emit({ kind: 'synced' })
      }
      emit({ kind: 'conflict', remote: remote.data, remoteVersion: remote.version, firstConnect: false })
    } catch (err) {
      fail(err)
    }
  }

  function syncNow(): Promise<void> {
    clearTimeout(timer)
    if (running) {
      again = true
      return running
    }
    running = (async () => {
      do {
        again = false
        await syncOnce()
      } while (again)
    })().finally(() => {
      running = null
    })
    return running
  }

  function onLocalChange() {
    if (!loadConfig(storage)) return
    updateConfig({ pending: true })
    emit()
    clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), debounceMs)
  }

  return {
    getState: () => state,

    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    /** Starts listening for changes and does a first pull. */
    start() {
      unsubscribe = store.onChange((origin) => origin === 'local' && onLocalChange())
      if (loadConfig(storage)) void syncNow()
    },

    stop() {
      unsubscribe?.()
      clearTimeout(timer)
    },

    syncNow,

    /**
     * Sets up sync with a token. Uses `gistId` if given, otherwise finds an
     * existing backup on the account, otherwise creates one from this device.
     * Throws GistError with a readable message if it can't.
     */
    async connect(token: string, gistId?: string) {
      token = token.trim()
      const api = makeApi(token)
      await api.verify()
      const id = gistId?.trim() || (await api.find())
      const local = store.getState().data

      if (!id) {
        const created = await api.create(local)
        saveConfig(storage, { token, gistId: created.id, baseVersion: created.version, pending: false, lastSyncedAt: stamp() })
        return emit({ kind: 'synced' })
      }

      const remote = await api.read(id)
      if (!remote.data) throw new GistError('other', 'That Gist doesn’t contain a Bet Tracker backup.')
      saveConfig(storage, { token, gistId: id, baseVersion: remote.version, pending: false, lastSyncedAt: stamp() })

      if (isBlank(local) || JSON.stringify(local) === JSON.stringify(remote.data)) {
        store.update(() => remote.data!, 'remote')
        return emit({ kind: 'synced' })
      }
      // Both sides have data: let the user choose.
      updateConfig({ pending: true, lastSyncedAt: undefined })
      emit({ kind: 'conflict', remote: remote.data, remoteVersion: remote.version, firstConnect: true })
    },

    /** Forgets the token on this device. The data and the Gist are left alone. */
    disconnect() {
      clearTimeout(timer)
      saveConfig(storage, null)
      emit({ kind: 'off' })
    },

    /** Conflict: overwrite the backup with this device's data. */
    async keepThisDevice() {
      const config = loadConfig(storage)
      if (!config) return
      emit({ kind: 'syncing' })
      try {
        const written = await makeApi(config.token).write(config.gistId, store.getState().data)
        updateConfig({ baseVersion: written.version, pending: false, lastSyncedAt: stamp() })
        emit({ kind: 'synced' })
      } catch (err) {
        fail(err)
      }
    },

    /**
     * Throws away this device's copy and reloads it from the backup, losing
     * any changes not yet backed up. For recovering a device in a bad state.
     * Throws GistError if the backup can't be read, leaving local data alone.
     */
    async resetFromBackup() {
      const config = loadConfig(storage)
      if (!config) throw new GistError('other', 'Backup isn’t set up on this device.')
      clearTimeout(timer)
      const remote = await makeApi(config.token).read(config.gistId)
      if (!remote.data) throw new GistError('other', 'The backup is missing or unreadable, so nothing was cleared.')
      store.update(() => remote.data!, 'remote')
      updateConfig({ baseVersion: remote.version, pending: false, lastSyncedAt: stamp() })
      emit({ kind: 'synced' })
    },

    /** Conflict: replace this device's data with the backup. */
    useBackup() {
      if (status.kind !== 'conflict' || !status.remote) return
      const { remote, remoteVersion } = status
      store.update(() => remote, 'remote')
      updateConfig({ baseVersion: remoteVersion, pending: false, lastSyncedAt: stamp() })
      emit({ kind: 'synced' })
    },
  }
}

export type SyncEngine = ReturnType<typeof createSyncEngine>

/** Nothing worth keeping yet: no people and no sessions. */
function isBlank(data: AppData): boolean {
  return data.people.length === 0 && data.sessions.length === 0
}
