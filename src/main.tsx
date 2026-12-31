import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import type { KeyValueStorage } from './storage/localData'
import { createStore } from './storage/store'
import { StoreProvider } from './storage/StoreProvider'
import { createSyncEngine } from './sync/engine'
import { createGistApi } from './sync/gistApi'
import { SyncProvider } from './sync/SyncProvider'

const storage = browserStorage()
const store = createStore(storage)
const sync = createSyncEngine({ store, storage, makeApi: (token) => createGistApi(token) })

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
    <StoreProvider store={store}>
      <SyncProvider engine={sync}>
        <App />
      </SyncProvider>
    </StoreProvider>
  </StrictMode>,
)
