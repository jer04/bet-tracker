import type { ReactNode } from 'react'
import { formatSignedCents } from '../domain/money'
import { personStats, type PersonSession } from '../domain/stats'
import { useStoreState } from '../storage/storeContext'
import { formatDate } from '../ui/dates'
import { netColor } from '../ui/format'
import { NetChart } from '../ui/NetChart'
import { routeHref } from '../ui/router'

/** One person's all-time record. Ignores the leaderboard filters on purpose: this is their lifetime page. */
export function PersonScreen({ id }: { id: string }) {
  const { data } = useStoreState()
  const person = data.people.find((p) => p.id === id)
  const activityName = (activityId: string) => data.activities.find((a) => a.id === activityId)?.name ?? 'Unknown'

  const back = (
    <a href={routeHref({ name: 'leaderboard' })} className="text-sm font-medium text-accent">
      ‹ Leaderboard
    </a>
  )

  if (!person) {
    return (
      <>
        {back}
        <h1 className="mt-2 text-2xl font-semibold">Person not found</h1>
      </>
    )
  }

  const stats = personStats(data.sessions, id)
  const newestFirst = [...stats.sessions].reverse()

  return (
    <>
      {back}
      <h1 className="mt-2 text-2xl font-semibold">
        {person.name}
        {person.removedAt && <span className="text-base font-normal text-ink-muted"> (removed)</span>}
      </h1>

      {stats.played === 0 ? (
        <p className="mt-4 text-ink-muted">No bets recorded yet.</p>
      ) : (
        <>
          <p className={`mt-3 text-4xl font-semibold tabular-nums ${netColor(stats.net)}`}>{formatSignedCents(stats.net)}</p>
          <p className="mt-1 text-sm text-ink-muted">
            Lifetime · {stats.played} played · {stats.up} up · {stats.down} down
          </p>

          {stats.sessions.length >= 2 && (
            <Block title="Running net">
              <div className="rounded-xl border border-line bg-surface px-2 pt-3 pb-1">
                <NetChart
                  points={stats.sessions.map((s) => ({
                    date: s.session.date,
                    cumulative: s.cumulative,
                    net: s.net,
                    label: activityName(s.session.activityId),
                  }))}
                />
              </div>
            </Block>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Highlight title="Biggest win" entry={stats.biggestWin} activityName={activityName} />
            <Highlight title="Worst loss" entry={stats.worstLoss} activityName={activityName} />
          </div>

          <Block title="By activity">
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {stats.byActivity.map((line) => (
                <li key={line.activityId} className="flex min-h-14 items-center justify-between gap-3 px-3 py-2">
                  <span>
                    <span className="block font-medium">{activityName(line.activityId)}</span>
                    <span className="block text-sm text-ink-muted">
                      {line.played} played · {line.up} up · {line.down} down
                    </span>
                  </span>
                  <span className={`font-semibold tabular-nums ${netColor(line.net)}`}>{formatSignedCents(line.net)}</span>
                </li>
              ))}
            </ul>
          </Block>

          <Block title="Sessions">
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {newestFirst.map((s) => (
                <li key={s.session.id}>
                  <a
                    href={routeHref({ name: 'editSession', id: s.session.id })}
                    className="flex min-h-14 items-center justify-between gap-3 px-3 py-2 hover:bg-surface-muted"
                  >
                    <span>
                      <span className="block font-medium">{activityName(s.session.activityId)}</span>
                      <span className="block text-sm text-ink-muted">{formatDate(s.session.date)}</span>
                    </span>
                    <span className="text-right">
                      <span className={`block font-semibold tabular-nums ${netColor(s.net)}`}>{formatSignedCents(s.net)}</span>
                      <span className="block text-xs text-ink-muted tabular-nums">total {formatSignedCents(s.cumulative)}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Block>
        </>
      )}
    </>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6" aria-label={title}>
      <h2 className="mb-2 text-sm font-semibold tracking-wide text-ink-muted uppercase">{title}</h2>
      {children}
    </section>
  )
}

function Highlight({
  title,
  entry,
  activityName,
}: {
  title: string
  entry?: PersonSession
  activityName: (id: string) => string
}) {
  const body = entry ? (
    <>
      <span className={`block text-xl font-semibold tabular-nums ${netColor(entry.net)}`}>{formatSignedCents(entry.net)}</span>
      <span className="mt-0.5 block truncate text-sm text-ink-muted">
        {activityName(entry.session.activityId)} · {formatDate(entry.session.date).replace(/^\w+, /, '')}
      </span>
    </>
  ) : (
    <span className="block text-xl font-semibold text-ink-muted">—</span>
  )
  const className = 'block rounded-xl border border-line bg-surface p-3'
  return (
    <section aria-label={title}>
      {entry ? (
        <a href={routeHref({ name: 'editSession', id: entry.session.id })} className={`${className} hover:bg-surface-muted`}>
          <span className="block text-xs font-semibold tracking-wide text-ink-muted uppercase">{title}</span>
          {body}
        </a>
      ) : (
        <div className={className}>
          <span className="block text-xs font-semibold tracking-wide text-ink-muted uppercase">{title}</span>
          {body}
        </div>
      )}
    </section>
  )
}
