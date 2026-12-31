import { useState } from 'react'
import {
  activeActivities,
  activePeople,
  activityNameProblem,
  addActivity,
  addBetLabel,
  addPerson,
  betLabelProblem,
  isActivityInSessions,
  isPersonInSessions,
  moveActivity,
  personNameProblem,
  removeActivity,
  removeBetLabel,
  removePerson,
  renameActivity,
  renameBetLabel,
  updatePerson,
} from '../domain/roster'
import type { Activity, Person } from '../domain/types'
import { useStore, useStoreState } from '../storage/storeContext'
import { Button, Chip, FieldError, Section, TextInput } from '../ui/controls'
import { BackupSection } from './settings/BackupSection'
import { DangerZone, DataSection } from './settings/DataSection'
import { SecuritySection } from './settings/SecuritySection'

export function SettingsScreen() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Settings</h1>
      <BackupSection />
      <SecuritySection />
      <DataSection />
      <ActivitiesSection />
      <RosterSection />
      <BetLabelsSection />
      <DangerZone />
    </>
  )
}

// ── Roster ────────────────────────────────────────────────────────────────

function RosterSection() {
  const store = useStore()
  const { data } = useStoreState()
  const people = [...activePeople(data)].sort((a, b) => a.name.localeCompare(b.name))
  const activities = activeActivities(data)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const remove = (person: Person) => {
    const kept = isPersonInSessions(data, person.id)
    const message = kept
      ? `Remove ${person.name} from the roster?\n\nTheir past sessions and leaderboard results stay, marked “removed”.`
      : `Delete ${person.name}?\n\nThey aren't in any sessions, so they'll be deleted completely.`
    if (!window.confirm(message)) return
    store.update((d) => removePerson(d, person.id))
    setEditingId(null)
  }

  return (
    <Section
      title="Roster"
      description="Tags put people at the top of the list when you pick players for that activity."
    >
      {people.length === 0 && !adding && <p className="mb-3 text-sm text-ink-muted">No one yet.</p>}

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface empty:hidden">
        {people.map((person) =>
          editingId === person.id ? (
            <li key={person.id} className="p-3">
              <PersonForm
                initial={person}
                activities={activities}
                submitLabel="Save"
                problem={(name) => personNameProblem(data, name, person.id)}
                onSubmit={(changes) => {
                  store.update((d) => updatePerson(d, person.id, changes))
                  setEditingId(null)
                }}
                onCancel={() => setEditingId(null)}
                onRemove={() => remove(person)}
              />
            </li>
          ) : (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => {
                  setEditingId(person.id)
                  setAdding(false)
                }}
                className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-surface-muted"
              >
                <span className="font-medium">{person.name}</span>
                <span className="truncate text-sm text-ink-muted">
                  {activities
                    .filter((a) => person.tags.includes(a.id))
                    .map((a) => a.name)
                    .join(' · ')}
                </span>
              </button>
            </li>
          ),
        )}
      </ul>

      {adding ? (
        <div className="mt-3 rounded-xl border border-line bg-surface p-3">
          <PersonForm
            initial={{ name: '', tags: [] }}
            activities={activities}
            submitLabel="Add"
            problem={(name) => personNameProblem(data, name)}
            onSubmit={(person) => {
              store.update((d) => addPerson(d, { id: crypto.randomUUID(), ...person }))
              setAdding(false)
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      ) : (
        <Button
          variant="secondary"
          className="mt-3"
          onClick={() => {
            setAdding(true)
            setEditingId(null)
          }}
        >
          + Add person
        </Button>
      )}
    </Section>
  )
}

function PersonForm({
  initial,
  activities,
  submitLabel,
  problem,
  onSubmit,
  onCancel,
  onRemove,
}: {
  initial: Pick<Person, 'name' | 'tags'>
  activities: Activity[]
  submitLabel: string
  problem: (name: string) => string | null
  onSubmit: (person: Pick<Person, 'name' | 'tags'>) => void
  onCancel: () => void
  onRemove?: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [tags, setTags] = useState(initial.tags)
  const [error, setError] = useState<string | null>(null)

  const toggle = (id: string) => setTags((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]))

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const p = problem(name)
        if (p) return setError(p)
        // Keep tags in activity order, dropping any for removed activities.
        onSubmit({ name, tags: activities.map((a) => a.id).filter((id) => tags.includes(id)) })
      }}
    >
      <TextInput
        autoFocus
        aria-label="Name"
        placeholder="Name"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          setError(null)
        }}
      />
      <FieldError>{error}</FieldError>

      {activities.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tags">
          {activities.map((a) => (
            <Chip key={a.id} selected={tags.includes(a.id)} onToggle={() => toggle(a.id)}>
              {a.name}
            </Chip>
          ))}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button type="submit" variant="primary">
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        {onRemove && (
          <Button variant="danger" className="ml-auto" onClick={onRemove}>
            Remove
          </Button>
        )}
      </div>
    </form>
  )
}

// ── Activities & bet labels ───────────────────────────────────────────────

function ActivitiesSection() {
  const store = useStore()
  const { data } = useStoreState()
  const activities = activeActivities(data)

  return (
    <Section title="Activities">
      <NameListEditor
        items={activities.map((a) => ({ key: a.id, name: a.name }))}
        addLabel="+ Add activity"
        problem={(name, key) => activityNameProblem(data, name, key)}
        onAdd={(name) => store.update((d) => addActivity(d, { id: crypto.randomUUID(), name }))}
        onRename={(key, name) => store.update((d) => renameActivity(d, key, name))}
        onMove={(key, dir) => store.update((d) => moveActivity(d, key, dir))}
        onRemove={(key) => {
          const activity = activities.find((a) => a.id === key)!
          const message = isActivityInSessions(data, key)
            ? `Remove ${activity.name}?\n\nPast ${activity.name} sessions stay. It won't be offered for new sessions, and it's taken off everyone's tags.`
            : `Delete ${activity.name}?\n\nNo sessions use it, so it'll be deleted completely.`
          if (window.confirm(message)) store.update((d) => removeActivity(d, key))
        }}
      />
    </Section>
  )
}

function BetLabelsSection() {
  const store = useStore()
  const { data } = useStoreState()

  return (
    <Section title="Bet labels" description="Suggestions when naming a bet. Changing these doesn't affect past bets.">
      <NameListEditor
        items={data.betLabels.map((label, i) => ({ key: String(i), name: label }))}
        addLabel="+ Add label"
        problem={(label, key) => betLabelProblem(data, label, key === undefined ? undefined : Number(key))}
        onAdd={(label) => store.update((d) => addBetLabel(d, label))}
        onRename={(key, label) => store.update((d) => renameBetLabel(d, Number(key), label))}
        onRemove={(key) => store.update((d) => removeBetLabel(d, Number(key)))}
      />
    </Section>
  )
}

/** A list of names you can add to, rename, remove from, and optionally reorder. */
function NameListEditor({
  items,
  addLabel,
  problem,
  onAdd,
  onRename,
  onRemove,
  onMove,
}: {
  items: { key: string; name: string }[]
  addLabel: string
  problem: (name: string, key?: string) => string | null
  onAdd: (name: string) => void
  onRename: (key: string, name: string) => void
  onRemove: (key: string) => void
  onMove?: (key: string, direction: -1 | 1) => void
}) {
  /** Key of the row being renamed, or 'new' while adding. */
  const [editing, setEditing] = useState<string | null>(null)

  return (
    <>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface empty:hidden">
        {items.map((item, i) =>
          editing === item.key ? (
            <li key={item.key} className="p-3">
              <NameForm
                initial={item.name}
                submitLabel="Save"
                problem={(name) => problem(name, item.key)}
                onSubmit={(name) => {
                  onRename(item.key, name)
                  setEditing(null)
                }}
                onCancel={() => setEditing(null)}
              />
            </li>
          ) : (
            <li key={item.key} className="flex min-h-12 items-center gap-1 py-1 pr-1 pl-3">
              <span className="flex-1 truncate">{item.name}</span>
              {onMove && (
                <>
                  <Button variant="ghost" aria-label={`Move ${item.name} up`} disabled={i === 0} onClick={() => onMove(item.key, -1)}>
                    ↑
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Move ${item.name} down`}
                    disabled={i === items.length - 1}
                    onClick={() => onMove(item.key, 1)}
                  >
                    ↓
                  </Button>
                </>
              )}
              <Button variant="ghost" onClick={() => setEditing(item.key)}>
                Rename
              </Button>
              <Button variant="ghost" aria-label={`Remove ${item.name}`} onClick={() => onRemove(item.key)}>
                ✕
              </Button>
            </li>
          ),
        )}
      </ul>

      {editing === 'new' ? (
        <div className="mt-3 rounded-xl border border-line bg-surface p-3">
          <NameForm
            initial=""
            submitLabel="Add"
            problem={(name) => problem(name)}
            onSubmit={(name) => {
              onAdd(name)
              setEditing(null)
            }}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : (
        <Button className="mt-3" onClick={() => setEditing('new')}>
          {addLabel}
        </Button>
      )}
    </>
  )
}

function NameForm({
  initial,
  submitLabel,
  problem,
  onSubmit,
  onCancel,
}: {
  initial: string
  submitLabel: string
  problem: (name: string) => string | null
  onSubmit: (name: string) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const p = problem(name)
        if (p) return setError(p)
        onSubmit(name)
      }}
    >
      <div className="flex gap-2">
        <TextInput
          autoFocus
          aria-label="Name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setError(null)
          }}
        />
        <Button type="submit" variant="primary">
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <FieldError>{error}</FieldError>
    </form>
  )
}
