import { useEffect, type ReactNode } from 'react'
import { SecurityContext, type Security } from './securityContext'

/** Provides the lock and tells it when the app goes to and returns from the background. */
export function SecurityProvider({ security, children }: { security: Security; children: ReactNode }) {
  useEffect(() => {
    const onChange = () => (document.visibilityState === 'hidden' ? security.lock.onHidden() : security.lock.onVisible())
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [security])

  return <SecurityContext.Provider value={security}>{children}</SecurityContext.Provider>
}
