import { useSyncExternalStore } from 'react'

/**
 * Whether the PIN screen is showing. Locks on open, and again when the app
 * comes back after a while in the background: installed phone apps are often
 * resumed rather than reopened, so "on open" alone would rarely ask.
 */

export const RELOCK_AFTER_MS = 5 * 60 * 1000

export function createLock({ locked, now = () => Date.now() }: { locked: boolean; now?: () => number }) {
  let isLocked = locked
  let hiddenAt: number | null = null
  let enabled = locked
  const listeners = new Set<() => void>()
  const set = (v: boolean) => {
    isLocked = v
    listeners.forEach((l) => l())
  }

  return {
    isLocked: () => isLocked,
    subscribe(l: () => void) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    unlock: () => set(false),
    /** Call when a PIN is turned on or off. Turning it off also unlocks. */
    setEnabled(on: boolean) {
      enabled = on
      if (!on) set(false)
    },
    onHidden() {
      hiddenAt = now()
    },
    onVisible() {
      if (enabled && hiddenAt !== null && now() - hiddenAt >= RELOCK_AFTER_MS) set(true)
      hiddenAt = null
    },
  }
}

export type Lock = ReturnType<typeof createLock>

export function useIsLocked(lock: Lock): boolean {
  return useSyncExternalStore(lock.subscribe, lock.isLocked)
}
