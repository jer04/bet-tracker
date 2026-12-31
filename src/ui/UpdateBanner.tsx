import { useRegisterSW } from 'virtual:pwa-register/react'

const HOUR = 60 * 60 * 1000

/**
 * Registers the offline cache, and when a new version of the app has been
 * deployed, offers to switch to it. It waits for a tap rather than reloading
 * on its own, so nobody loses their place mid-entry. (A new session in
 * progress is kept as a draft either way.)
 */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Installed apps can stay open for days; look for a new version hourly.
      if (registration) setInterval(() => void registration.update(), HOUR)
    },
  })

  if (!needRefresh) return null
  return (
    <div
      role="status"
      className="fixed inset-x-4 top-[max(0.75rem,env(safe-area-inset-top))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-line bg-surface p-3 text-sm shadow-lg"
    >
      <p className="flex-1">A new version of Bet Tracker is ready.</p>
      <button type="button" onClick={() => setNeedRefresh(false)} className="text-ink-muted hover:text-ink">
        Later
      </button>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="rounded-lg bg-accent px-3 py-1.5 font-medium text-white hover:bg-accent-strong"
      >
        Reload
      </button>
    </div>
  )
}
