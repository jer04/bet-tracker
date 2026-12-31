import { createContext, useContext, useSyncExternalStore } from 'react'
import type { SyncEngine, SyncState } from './engine'

export const SyncContext = createContext<SyncEngine | null>(null)

export function useSyncEngine(): SyncEngine {
  const engine = useContext(SyncContext)
  if (!engine) throw new Error('useSyncEngine must be used inside <SyncProvider>')
  return engine
}

/** Current sync status; re-renders when it changes. */
export function useSyncState(): SyncState {
  const engine = useSyncEngine()
  return useSyncExternalStore(engine.subscribe, engine.getState)
}
