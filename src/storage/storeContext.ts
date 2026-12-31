import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Store, StoreState } from './store'

export const StoreContext = createContext<Store | null>(null)

/** The current state; the component re-renders whenever it changes. */
export function useStoreState(): StoreState {
  const store = useStore()
  return useSyncExternalStore(store.subscribe, store.getState)
}

/** The store itself, for calling update(). */
export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside <StoreProvider>')
  return store
}
