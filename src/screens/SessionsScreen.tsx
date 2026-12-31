import { formatCents, formatSignedCents } from '../domain/money'
import { newestFirst, sessionResults, sessionStakes } from '../domain/sessions'
import { filterSessions } from '../domain/stats'
import type { AppData, Session } from '../domain/types'
import { useStoreState } from '../storage/storeContext'
import { formatDate, todayLocal } from '../ui/dates'
import { FilterBar } from '../ui/FilterBar'
import { isFiltered, setFilter, useFilter } from '../ui/filters'
import { netColor } from '../ui/format'
import { routeHref } from '../ui/router'

export function SessionsScreen() {
  const { data } = useStoreState()
  const filter = useFilter()
  const sessions = newestFirst(filterSessions(data.sessions, filter, todayLocal()))

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Sessions</h1>
      <FilterBar />

      {data.sessions.length === 0 ? (
        <p className="mt-8 text-center text-ink-muted">No sessions yet. Tap “New session” to record one.</p>
      ) : sessions.length === 0 ? (
        <div className="mt-8 text-center text-ink-muted">
          <p>No sessions match these filters.</p>
          {isFiltered(filter) && (
            <button type="button" className="mt-2 text-sm font-medium text-accent" onClick={() => setFilter({ range: { kind: 'all' } })}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="mt-4 text-sm text-ink-muted">
            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
          </p>
          <ul className="mt-2 space-y-3">
            {sessions.map((s) => (
              <li key={s.id}>
                <SessionCard session={s} data={data} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function SessionCard({ session, data }: { session: Session; data: AppData }) {
  const person = (id: string) => data.people.find((p) => p.id === id)
  const activity = data.activities.find((a) => a.id === session.activityId)?.name ?? 'Unknown activity'
  const labels = session.bets.map((b) => b.label).filter(Boolean)
  const betSummary = labels.length
    ? labels.join(' · ')
    : `${session.bets.length} ${session.bets.length === 1 ? 'bet' : 'bets'}`

  return (
    <a
      href={routeHref({ name: 'editSession', id: session.id })}
      aria-label={`${activity}, ${formatDate(session.date)}`}
      className="block rounded-xl border border-line bg-surface p-3 hover:bg-surface-muted"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{activity}</span>
        <span className="text-sm text-ink-muted">{formatDate(session.date)}</span>
      </div>
      <p className="mt-0.5 truncate text-sm text-ink-muted">
        {betSummary} · {formatCents(sessionStakes(session))} in play
      </p>

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {sessionResults(session).map(({ personId, net }) => {
          const p = person(personId)
          return (
            <li key={personId} className="whitespace-nowrap">
              <span className={p?.removedAt ? 'text-ink-muted line-through decoration-1' : ''}>{p?.name ?? 'Unknown'}</span>{' '}
              <span className={`font-medium tabular-nums ${netColor(net)}`}>{formatSignedCents(net)}</span>
            </li>
          )
        })}
      </ul>

      {session.notes && <p className="mt-2 line-clamp-2 text-sm text-ink-muted italic">{session.notes}</p>}
    </a>
  )
}
