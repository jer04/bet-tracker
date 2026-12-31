import { useEffect, type ReactNode } from 'react'
import type { SyncEngine } from './engine'
import { SyncContext } from './syncContext'

/**
 * Starts sync and re-syncs when the phone comes back online or the app
 * comes back to the foreground (where most "on open" moments happen for an
 * installed app that was never fully closed).
 */
export function SyncProvider({ engine, children }: { engine: SyncEngine; children: ReactNode }) {
  useEffect(() => {
    engine.start()
    const sync = () => void engine.syncNow()
    const onVisible = () => document.visibilityState === 'visible' && sync()
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      engine.stop()
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [engine])

  return <SyncContext.Provider value={engine}>{children}</SyncContext.Provider>
}
