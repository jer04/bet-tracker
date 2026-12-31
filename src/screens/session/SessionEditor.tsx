import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { formatSignedCents } from '../../domain/money'
import { addPerson, personNameProblem } from '../../domain/roster'
import {
  activityOptions,
  addBet,
  draftNets,
  draftProblems,
  draftToSession,
  pickerOrder,
  removeBet,
  saveSession,
  setParticipants,
  switchKind,
  updateBet,
  type SessionDraft,
} from '../../domain/sessionDraft'
import { useStore, useStoreState } from '../../storage/storeContext'
import { Button, Chip, FieldError, Segmented, TextInput } from '../../ui/controls'
import { netColor } from '../../ui/format'
import { H2HBetEditor } from './H2HBetEditor'
import { PotBetEditor } from './PotBetEditor'

/**
 * The one-screen form for recording a session and its bets.
 * Used for new sessions now, and for editing saved ones in step 6.
 */
export function SessionEditor({
  initial,
  title,
  saveLabel = 'Save session',
  onDraftChange,
  onSaved,
  onCancel,
  onDelete,
  resumed,
}: {
  initial: SessionDraft
  title: string
  saveLabel?: string
  /** Shown as a Delete button at the bottom when editing a saved session. */
  onDelete?: () => void
  onDraftChange?: (draft: SessionDraft) => void
  onSaved: () => void
  onCancel: (dirty: boolean) => void
  /** Shows a note that this draft was restored from last time. */
  resumed?: boolean
}) {
  const store = useStore()
  const { data } = useStoreState()
  const [draft, setDraft] = useState(initial)
  const [triedToSave, setTriedToSave] = useState(false)

  useEffect(() => onDraftChange?.(draft), [draft, onDraftChange])

  const names = useMemo(() => new Map(data.people.map((p) => [p.id, p.name])), [data.people])
  const nameOf = (id: string) => names.get(id) ?? 'Someone'
  const problems = draftProblems(draft, data)
  const nets = draftNets(draft)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)

  const save = () => {
    setTriedToSave(true)
    if (problems.length) return
    store.update((d) => saveSession(d, draftToSession(draft, d, new Date(), () => crypto.randomUUID())))
    onSaved()
  }

  return (
    <div className="pb-24">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <Button variant="ghost" onClick={() => onCancel(dirty)}>
          Cancel
        </Button>
      </div>

      {resumed && (
        <p className="mb-4 rounded-lg bg-surface-muted p-3 text-sm text-ink-muted">
          Picked up where you left off. Cancel to start over.
        </p>
      )}

      <Field label="Date">
        <TextInput
          type="date"
          value={draft.date}
          onChange={(e) => setDraft({ ...draft, date: e.target.value })}
          className="max-w-48"
        />
      </Field>

      <Field label="Activity">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Activity">
          {activityOptions(data, draft.activityId).map((a) => (
            <Chip key={a.id} selected={draft.activityId === a.id} onToggle={() => setDraft({ ...draft, activityId: a.id })}>
              {a.name}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Players">
        <PlayerPicker draft={draft} onChange={(ids) => setDraft(setParticipants(draft, ids))} />
      </Field>

      <div className="mt-6 space-y-4">
        {draft.bets.map((bet, i) => (
          <section key={bet.id} aria-label={`Bet ${i + 1}`} className="rounded-xl border border-line bg-surface p-3">
            <BetHeader
              index={i}
              total={draft.bets.length}
              label={bet.label}
              kind={bet.kind}
              betLabels={data.betLabels}
              onLabel={(label) => setDraft(updateBet(draft, bet.id, (b) => ({ ...b, label })))}
              onKind={(kind) => setDraft(updateBet(draft, bet.id, (b) => switchKind(b, kind, draft.participantIds)))}
              onRemove={() => setDraft(removeBet(draft, bet.id))}
            />
            {bet.kind === 'pot' ? (
              <PotBetEditor
                bet={bet}
                participantIds={draft.participantIds}
                nameOf={nameOf}
                onChange={(next) => setDraft(updateBet(draft, bet.id, () => next))}
              />
            ) : (
              <H2HBetEditor
                bet={bet}
                participantIds={draft.participantIds}
                nameOf={nameOf}
                onChange={(next) => setDraft(updateBet(draft, bet.id, () => next))}
              />
            )}
          </section>
        ))}
      </div>

      <Button className="mt-3" onClick={() => setDraft(addBet(draft, crypto.randomUUID()))}>
        + Add another bet
      </Button>

      <Field label="Notes">
        <textarea
          value={draft.notes}
          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          rows={2}
          placeholder="Optional"
          className="w-full rounded-lg border border-line bg-surface p-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
        />
      </Field>

      {draft.participantIds.length > 0 && (
        <section className="mt-6" aria-label="Session totals">
          <h2 className="text-sm font-semibold tracking-wide text-ink-muted uppercase">Session totals</h2>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
            {draft.participantIds.map((id) => {
              const net = nets.get(id) ?? 0
              return (
                <li key={id} className="flex min-h-11 items-center justify-between px-3">
                  <span>{nameOf(id)}</span>
                  <span className={`tabular-nums font-medium ${netColor(net)}`}>{formatSignedCents(net)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {triedToSave && problems.length > 0 && (
        <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-300">
          <p className="font-medium">Can’t save yet:</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {onDelete && (
        <Button variant="danger" className="mt-8 w-full" onClick={onDelete}>
          Delete session
        </Button>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto max-w-xl">
          <Button variant="primary" className="w-full min-h-12 text-base" onClick={save}>
            {saveLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-5 first:mt-0">
      <div className="mb-2 text-sm font-semibold tracking-wide text-ink-muted uppercase">{label}</div>
      {children}
    </div>
  )
}

function BetHeader({
  index,
  total,
  label,
  kind,
  betLabels,
  onLabel,
  onKind,
  onRemove,
}: {
  index: number
  total: number
  label: string
  kind: 'pot' | 'h2h'
  betLabels: string[]
  onLabel: (label: string) => void
  onKind: (kind: 'pot' | 'h2h') => void
  onRemove: () => void
}) {
  const listId = `bet-labels-${index}`
  return (
    <div className="mb-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">Bet {index + 1}</span>
        <div className="ml-auto flex items-center gap-1">
          <Segmented
            label="Bet type"
            value={kind}
            onChange={onKind}
            options={[
              { value: 'pot', label: 'Pot' },
              { value: 'h2h', label: 'H2H' },
            ]}
          />
          {total > 1 && (
            <Button variant="ghost" aria-label={`Remove bet ${index + 1}`} onClick={onRemove}>
              ✕
            </Button>
          )}
        </div>
      </div>
      <TextInput
        className="mt-2"
        list={listId}
        aria-label="Bet label"
        placeholder="Label (optional), e.g. Skins"
        value={label}
        onChange={(e) => onLabel(e.target.value)}
      />
      <datalist id={listId}>
        {betLabels.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </div>
  )
}

function PlayerPicker({ draft, onChange }: { draft: SessionDraft; onChange: (ids: string[]) => void }) {
  const store = useStore()
  const { data } = useStoreState()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  // People since removed from the roster still show if they're in this session, so they can be taken out.
  const removedHere = data.people.filter((p) => p.removedAt && draft.participantIds.includes(p.id))
  const people = [...pickerOrder(data.people, draft.activityId), ...removedHere]

  const toggle = (id: string) =>
    onChange(draft.participantIds.includes(id) ? draft.participantIds.filter((x) => x !== id) : [...draft.participantIds, id])

  const addNew = () => {
    const problem = personNameProblem(data, name)
    if (problem) return setError(problem)
    const id = crypto.randomUUID()
    store.update((d) => addPerson(d, { id, name, tags: draft.activityId ? [draft.activityId] : [] }))
    onChange([...draft.participantIds, id])
    setName('')
    setAdding(false)
  }

  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Players">
        {people.map((p) => (
          <Chip key={p.id} selected={draft.participantIds.includes(p.id)} onToggle={() => toggle(p.id)}>
            {p.name}
            {p.removedAt && <span className="text-ink-muted"> (removed)</span>}
          </Chip>
        ))}
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="min-h-8 rounded-full border border-dashed border-line px-3 text-sm text-ink-muted hover:text-ink"
          >
            + New person
          </button>
        )}
      </div>
      {adding && (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault()
            addNew()
          }}
        >
          <div className="flex gap-2">
            <TextInput
              autoFocus
              aria-label="New person’s name"
              placeholder="Name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError(null)
              }}
            />
            <Button type="submit" variant="primary">
              Add
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
          <FieldError>{error}</FieldError>
        </form>
      )}
    </>
  )
}
