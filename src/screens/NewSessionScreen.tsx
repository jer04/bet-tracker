import { useCallback, useState } from 'react'
import { emptyDraft, setParticipants, type SessionDraft } from '../domain/sessionDraft'
import { clearDraft, loadDraft, saveDraft } from '../storage/draftStorage'
import { useStoreState } from '../storage/storeContext'
import { todayLocal } from '../ui/dates'
import { navigate } from '../ui/router'
import { SessionEditor } from './session/SessionEditor'

/** New session: resumes an unfinished one if there is one, otherwise starts blank. */
export function NewSessionScreen() {
  const { data } = useStoreState()
  const [start] = useState(() => {
    const saved = loadDraft()
    if (!saved) return { draft: emptyDraft(todayLocal(), () => crypto.randomUUID()), resumed: false }
    // Drop anyone who was taken off the roster since the draft was saved.
    const active = new Set(data.people.filter((p) => !p.removedAt).map((p) => p.id))
    return { draft: setParticipants(saved, saved.participantIds.filter((id) => active.has(id))), resumed: true }
  })

  const onDraftChange = useCallback(
    (draft: SessionDraft) => keepDraft(draft, start.draft, start.resumed),
    [start],
  )

  return (
    <SessionEditor
      title="New session"
      initial={start.draft}
      resumed={start.resumed}
      onDraftChange={onDraftChange}
      onSaved={() => {
        clearDraft()
        navigate({ name: 'sessions' })
      }}
      onCancel={(dirty) => {
        if ((dirty || start.resumed) && !window.confirm('Discard this session?')) return
        clearDraft()
        navigate({ name: 'leaderboard' })
      }}
    />
  )
}

/** Keeps the draft once something has been entered, so an untouched form isn't "resumed" later. */
function keepDraft(draft: SessionDraft, initial: SessionDraft, resumed: boolean) {
  const untouched = !resumed && JSON.stringify(draft) === JSON.stringify(initial)
  if (untouched) clearDraft()
  else saveDraft(draft)
}
