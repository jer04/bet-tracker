import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { createLock } from './security/lock'
import { hasPin } from './security/pin'
import { SecurityProvider } from './security/SecurityProvider'
import type { KeyValueStorage } from './storage/localData'
import { createStore } from './storage/store'
import { StoreProvider } from './storage/StoreProvider'
import { createSyncEngine } from './sync/engine'
import { createGistApi } from './sync/gistApi'
import { SyncProvider } from './sync/SyncProvider'
import { UpdateBanner } from './ui/UpdateBanner'

const storage = browserStorage()
const store = createStore(storage)
const sync = createSyncEngine({ store, storage, makeApi: (token) => createGistApi(token) })
const security = { storage, lock: createLock({ locked: hasPin(storage) }) }

/** localStorage, or a stand-in that reports the problem if the browser blocks it. */
function browserStorage(): KeyValueStorage & { removeItem?: (key: string) => void } {
  try {
    return window.localStorage
  } catch {
    const blocked = () => {
      throw new Error('this browser is blocking storage for the app')
    }
    return { getItem: blocked, setItem: blocked }
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SecurityProvider security={security}>
      <StoreProvider store={store}>
        <SyncProvider engine={sync}>
          <App />
        </SyncProvider>
      </StoreProvider>
    </SecurityProvider>
    <UpdateBanner />
  </StrictMode>,
)
