import { useEffect, type ReactNode } from 'react'
import { syncAcrossTabs, type Store } from './store'
import { StoreContext } from './storeContext'

export function StoreProvider({ store, children }: { store: Store; children: ReactNode }) {
  useEffect(() => syncAcrossTabs(store), [store])
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}
