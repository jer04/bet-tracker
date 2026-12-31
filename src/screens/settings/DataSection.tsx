import { useRef, useState } from 'react'
import type { AppData } from '../../domain/types'
import { appDataProblems } from '../../domain/validate'
import { clearDraft } from '../../storage/draftStorage'
import { useStore, useStoreState } from '../../storage/storeContext'
import { serializeBackup } from '../../sync/gistApi'
import { useSyncEngine, useSyncState } from '../../sync/syncContext'
import { Button, Section } from '../../ui/controls'
import { todayLocal } from '../../ui/dates'

/** Export / import a JSON file. The file never contains the GitHub token. */
export function DataSection() {
  const store = useStore()
  const { data } = useStoreState()
  const sync = useSyncState()
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const exportFile = () => {
    const blob = new Blob([serializeBackup(data)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bet-tracker-${todayLocal()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage({ tone: 'ok', text: `Exported ${describe(data)}.` })
  }

  const importFile = async (file: File) => {
    let parsed: unknown
    try {
      parsed = JSON.parse(await file.text())
    } catch {
      return setMessage({ tone: 'error', text: `“${file.name}” isn’t a Bet Tracker file.` })
    }
    const problems = appDataProblems(parsed)
    if (problems.length) {
      return setMessage({ tone: 'error', text: `Can’t import “${file.name}”: ${problems.join(' ')}` })
    }
    const incoming = parsed as AppData
    const backupNote = sync.status.kind === 'off' ? '' : '\n\nYour Gist backup will be updated to match.'
    const ok = window.confirm(
      `Replace everything on this device with this file?\n\nFile: ${describe(incoming)}\nThis device now: ${describe(data)}${backupNote}\n\nThis can’t be undone. Export first if you might want the current data back.`,
    )
    if (!ok) return setMessage(null)
    store.update(() => incoming)
    clearDraft()
    setMessage({ tone: 'ok', text: `Imported ${describe(incoming)}.` })
  }

  return (
    <Section title="Data" description="A file copy of everything, separate from the GitHub backup. It never includes your token.">
      <div className="flex flex-wrap gap-2">
        <Button onClick={exportFile}>Export JSON</Button>
        <Button onClick={() => fileInput.current?.click()}>Import JSON…</Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Import file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = '' // allow picking the same file again
            if (file) void importFile(file)
          }}
        />
      </div>
      <p className="mt-2 text-sm text-ink-muted">Importing replaces all data on this device. It doesn’t merge.</p>
      {message && (
        <p
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={`mt-3 rounded-lg p-3 text-sm ${
            message.tone === 'error'
              ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300'
              : 'bg-surface-muted text-ink'
          }`}
        >
          {message.text}
        </p>
      )}
    </Section>
  )
}

/** Wipe this device's copy and re-pull it from the Gist. */
export function DangerZone() {
  const engine = useSyncEngine()
  const sync = useSyncState()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const connected = sync.status.kind !== 'off'

  const clearCache = async () => {
    const warning = sync.pending
      ? '\n\nThis device has changes that aren’t backed up yet. They will be lost.'
      : ''
    if (!window.confirm(`Clear this device’s data and reload it from your Gist backup?${warning}`)) return
    setBusy(true)
    setError(null)
    try {
      await engine.resetFromBackup()
      clearDraft()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title="Danger zone">
      <div className="rounded-xl border border-red-300 p-3 dark:border-red-900">
        <p className="font-medium">Clear local cache</p>
        <p className="mt-1 text-sm text-ink-muted">
          {connected
            ? 'Throws away this device’s copy and reloads everything from your Gist backup. Use it if the data here looks wrong.'
            : 'Needs backup to be connected, so there’s a copy to reload from. Without it, clearing would erase everything.'}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <Button variant="danger" className="mt-3" disabled={!connected || busy} onClick={() => void clearCache()}>
          {busy ? 'Reloading…' : 'Clear and reload from backup'}
        </Button>
      </div>
    </Section>
  )
}

function describe(d: AppData): string {
  const s = d.sessions.length
  const p = d.people.filter((x) => !x.removedAt).length
  return `${s} ${s === 1 ? 'session' : 'sessions'}, ${p} ${p === 1 ? 'person' : 'people'}`
}
