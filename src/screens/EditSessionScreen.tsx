import { useState } from 'react'
import { sessionToDraft } from '../domain/sessionDraft'
import { deleteSession } from '../domain/sessions'
import { useStore, useStoreState } from '../storage/storeContext'
import { routeHref, navigate } from '../ui/router'
import { SessionEditor } from './session/SessionEditor'

/** Edit or delete a saved session. Unsaved edits aren't kept if the app closes. */
export function EditSessionScreen({ id }: { id: string }) {
  const store = useStore()
  const { data } = useStoreState()
  const session = data.sessions.find((s) => s.id === id)
  // Snapshot once, so the form isn't reset if the data changes underneath it.
  const [initial] = useState(() => (session ? sessionToDraft(session) : null))

  if (!session || !initial) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Session not found</h1>
        <p className="mt-2 text-ink-muted">It may have been deleted.</p>
        <a href={routeHref({ name: 'sessions' })} className="mt-4 inline-block font-medium text-accent">
          Back to Sessions
        </a>
      </>
    )
  }

  const backToList = () => navigate({ name: 'sessions' })

  return (
    <SessionEditor
      title="Edit session"
      saveLabel="Save changes"
      initial={initial}
      onSaved={backToList}
      onCancel={(dirty) => {
        if (dirty && !window.confirm('Discard your changes?')) return
        backToList()
      }}
      onDelete={() => {
        if (!window.confirm('Delete this session?\n\nIts bets will be removed from everyone’s totals. This can’t be undone.')) return
        store.update((d) => deleteSession(d, id))
        backToList()
      }}
    />
  )
}
