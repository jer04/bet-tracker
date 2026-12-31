import { useState } from 'react'
import type { SyncStatus } from '../../sync/engine'
import { useSyncEngine, useSyncState } from '../../sync/syncContext'
import { Button, FieldError, Section, TextInput } from '../../ui/controls'
import { timeAgo } from '../../ui/dates'

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=Bet%20Tracker'

export function BackupSection() {
  const sync = useSyncState()
  return (
    <Section title="Backup">
      {sync.status.kind === 'off' ? <ConnectForm /> : <Connected />}
    </Section>
  )
}

function ConnectForm({ gistId: knownGistId }: { gistId?: string }) {
  const engine = useSyncEngine()
  const [token, setToken] = useState('')
  const [gistId, setGistId] = useState(knownGistId ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      className="rounded-xl border border-line bg-surface p-3"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!token.trim()) return setError('Paste your token first.')
        setBusy(true)
        setError(null)
        try {
          await engine.connect(token, gistId)
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <p className="text-sm">
        Your data only lives on this device right now. Connect GitHub to back it up to a private Gist that only you can see.
      </p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-muted">
        <li>
          <a href={TOKEN_URL} target="_blank" rel="noreferrer" className="font-medium text-accent">
            Create a GitHub token
          </a>{' '}
          (opens GitHub with only “gist” access ticked). Pick an expiry, then generate it.
        </li>
        <li>Copy the token and paste it below. It’s stored only on this device.</li>
      </ol>

      <TextInput
        className="mt-3"
        type="password"
        autoComplete="off"
        spellCheck={false}
        aria-label="GitHub token"
        placeholder="ghp_…"
        value={token}
        onChange={(e) => {
          setToken(e.target.value)
          setError(null)
        }}
      />

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-ink-muted">Have more than one backup?</summary>
        <p className="mt-2 text-ink-muted">
          The app finds your existing backup by itself. Only fill this in to pick a specific Gist.
        </p>
        <TextInput
          className="mt-2"
          aria-label="Backup Gist ID"
          placeholder="Gist ID (optional)"
          spellCheck={false}
          value={gistId}
          onChange={(e) => setGistId(e.target.value)}
        />
      </details>

      <FieldError>{error}</FieldError>
      <Button type="submit" variant="primary" className="mt-3" disabled={busy}>
        {busy ? 'Connecting…' : 'Connect'}
      </Button>
    </form>
  )
}

function Connected() {
  const engine = useSyncEngine()
  const sync = useSyncState()
  const [reconnecting, setReconnecting] = useState(false)

  if (reconnecting) return <ConnectForm gistId={sync.gistId} />

  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <StatusLine status={sync.status} />
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-muted">Last synced</dt>
        <dd>{sync.lastSyncedAt ? timeAgo(sync.lastSyncedAt) : 'Not yet'}</dd>
        <dt className="text-ink-muted">Changes</dt>
        <dd>{sync.pending ? 'Some not backed up yet' : 'All backed up'}</dd>
        <dt className="text-ink-muted">Gist</dt>
        <dd className="truncate">
          <a href={`https://gist.github.com/${sync.gistId}`} target="_blank" rel="noreferrer" className="text-accent">
            {sync.gistId}
          </a>
        </dd>
      </dl>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => void engine.syncNow()} disabled={sync.status.kind === 'syncing' || sync.status.kind === 'conflict'}>
          Sync now
        </Button>
        {sync.status.kind === 'error' && (
          <Button
            onClick={() => {
              engine.disconnect()
              setReconnecting(true)
            }}
          >
            Use a new token
          </Button>
        )}
        <Button
          variant="danger"
          className="ml-auto"
          onClick={() => {
            if (
              window.confirm(
                'Stop backing up on this device?\n\nYour data stays here and in the Gist. You’ll need a token to reconnect.',
              )
            )
              engine.disconnect()
          }}
        >
          Disconnect
        </Button>
      </div>
    </div>
  )
}

function StatusLine({ status }: { status: SyncStatus }) {
  const [dot, text] = describe(status)
  return (
    <p className="flex items-center gap-2 text-sm font-medium" role="status">
      <span className={`size-2.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      {text}
    </p>
  )
}

function describe(status: SyncStatus): [string, string] {
  switch (status.kind) {
    case 'synced':
      return ['bg-accent', 'Backed up']
    case 'syncing':
      return ['bg-amber-500 animate-pulse', 'Syncing…']
    case 'offline':
      return ['bg-ink-muted', 'Offline. Will sync when you’re back online.']
    case 'conflict':
      return ['bg-amber-500', 'Waiting for you to choose which copy to keep (see the banner at the top).']
    case 'error':
      return ['bg-red-500', `Not syncing: ${status.message}`]
    case 'off':
      return ['bg-ink-muted', 'Off']
  }
}
