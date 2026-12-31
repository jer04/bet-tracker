import { createContext, useContext } from 'react'
import type { KeyValueStorage } from '../storage/localData'
import type { Lock } from './lock'

export interface Security {
  lock: Lock
  storage: KeyValueStorage & { removeItem?: (key: string) => void }
}

export const SecurityContext = createContext<Security | null>(null)

export function useSecurity(): Security {
  const s = useContext(SecurityContext)
  if (!s) throw new Error('useSecurity must be used inside <SecurityProvider>')
  return s
}
