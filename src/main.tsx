import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import type { KeyValueStorage } from './storage/localData'
import { createStore } from './storage/store'
import { StoreProvider } from './storage/StoreProvider'

const store = createStore(browserStorage())

/** localStorage, or a stand-in that reports the problem if the browser blocks it. */
function browserStorage(): KeyValueStorage {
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
      <App />
    </StoreProvider>
  </StrictMode>,
)
