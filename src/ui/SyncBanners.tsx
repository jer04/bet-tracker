import { useState, type ReactNode } from 'react'
import type { AppData } from '../domain/types'
import { useStoreState } from '../storage/storeContext'
import { useSyncEngine, useSyncState } from '../sync/syncContext'
import { Button } from './controls'
import { routeHref, type Route } from './router'

/** Every app-wide sync message: a choice to make, a broken backup, or a nudge to set one up. */
export function SyncBanners({ route }: { route: Route }) {
  const sync = useSyncState()
  const { data } = useStoreState()
  const [nagDismissed, setNagDismissed] = useState(false)

  if (sync.status.kind === 'conflict') return <ConflictBanner />

  if (sync.status.kind === 'error' && route.name !== 'settings') {
    return (
      <Banner tone="red">
        Backup isn’t working: {sync.status.message}{' '}
        <a href={routeHref({ name: 'settings' })} className="font-medium underline">
          Open Settings
        </a>
      </Banner>
    )
  }

  const worthNagging = data.sessions.length > 0 && !nagDismissed && route.name !== 'settings' && route.name !== 'newSession' && route.name !== 'editSession'
  if (sync.status.kind === 'off' && worthNagging) {
    return (
      <Banner tone="amber">
        <span>Your bets only live on this device. If it’s lost or the browser is cleared, they’re gone.</span>
        <span className="mt-2 flex gap-2">
          <a href={routeHref({ name: 'settings' })} className="inline-flex min-h-9 items-center rounded-lg bg-amber-900/90 px-3 text-sm font-medium text-white dark:bg-amber-200 dark:text-amber-950">
            Set up backup
          </a>
          <button type="button" onClick={() => setNagDismissed(true)} className="min-h-9 px-2 text-sm">
            Later
          </button>
        </span>
      </Banner>
    )
  }
  return null
}

function ConflictBanner() {
  const engine = useSyncEngine()
  const sync = useSyncState()
  const { data } = useStoreState()
  if (sync.status.kind !== 'conflict') return null
  const { remote, firstConnect } = sync.status

  return (
    <Banner tone="amber">
      <span className="block font-semibold">Which copy should be kept?</span>
      <span className="mt-1 block">
        {firstConnect
          ? 'This device and your backup both have data, and they’re different.'
          : 'Your backup was changed on another device, and this device has changes that aren’t backed up.'}{' '}
        One copy will replace the other.
      </span>
      <span className="mt-2 block text-xs">
        This device: {summary(data)}
        <br />
        Backup: {remote ? summary(remote) : 'missing or unreadable'}
      </span>
      <span className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={() => {
            if (window.confirm('Overwrite the backup with this device’s data?\n\nThe other copy will be replaced.')) void engine.keepThisDevice()
          }}
        >
          Keep this device’s
        </Button>
        {remote && (
          <Button
            onClick={() => {
              if (window.confirm('Replace everything on this device with the backup?\n\nChanges made here will be lost.')) engine.useBackup()
            }}
          >
            Use the backup
          </Button>
        )}
      </span>
    </Banner>
  )
}

/** "5 sessions, 2 people · last edited Dec 31, 8:41 PM": the edit time is what tells two copies apart. */
function summary(d: AppData): string {
  const lastEdit = d.sessions.reduce((latest, s) => (s.updatedAt > latest ? s.updatedAt : latest), '')
  const when = lastEdit
    ? ` · last edited ${new Date(lastEdit).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
    : ''
  return `${d.sessions.length} sessions, ${d.people.length} people${when}`
}

function Banner({ tone, children }: { tone: 'amber' | 'red'; children: ReactNode }) {
  const tones = {
    amber: 'bg-amber-100 text-amber-950 dark:bg-amber-900/40 dark:text-amber-100',
    red: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200',
  }
  return (
    <div role="alert" className={`mb-4 flex flex-col rounded-lg p-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  )
}
