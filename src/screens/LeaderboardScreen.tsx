import { formatSignedCents } from '../domain/money'
import { filterSessions, leaderboard, type LeaderboardRow } from '../domain/stats'
import { useStoreState } from '../storage/storeContext'
import { todayLocal } from '../ui/dates'
import { FilterBar } from '../ui/FilterBar'
import { isFiltered, setFilter, useFilter } from '../ui/filters'
import { netColor } from '../ui/format'
import { routeHref } from '../ui/router'

export function LeaderboardScreen() {
  const { data } = useStoreState()
  const filter = useFilter()
  const sessions = filterSessions(data.sessions, filter, todayLocal())
  const rows = leaderboard(sessions, data.people)

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Leaderboard</h1>
      <FilterBar />

      {data.sessions.length === 0 ? (
        <p className="mt-8 text-center text-ink-muted">Record a session and the standings will show up here.</p>
      ) : rows.length === 0 ? (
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
            From {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
          </p>
          <ol className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {rows.map((row) => (
              <li key={row.personId}>
                <Row row={row} />
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}

function Row({ row }: { row: LeaderboardRow }) {
  return (
    <a
      href={routeHref({ name: 'person', id: row.personId })}
      className="flex min-h-16 items-center gap-3 px-3 py-2 hover:bg-surface-muted"
    >
      <span className="w-6 shrink-0 text-center text-sm font-semibold text-ink-muted tabular-nums" aria-label={`Rank ${row.rank}`}>
        {row.rank}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-medium ${row.removed ? 'text-ink-muted' : ''}`}>
          {row.name}
          {row.removed && <span className="text-sm font-normal"> (removed)</span>}
        </span>
        <span className="block text-sm text-ink-muted">
          {row.played} played · {row.up} up · {row.down} down
        </span>
      </span>
      <span className={`shrink-0 text-right font-semibold tabular-nums ${netColor(row.net)}`}>{formatSignedCents(row.net)}</span>
    </a>
  )
}
