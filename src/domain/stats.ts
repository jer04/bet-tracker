import { betNets } from './bets'
import type { Cents, DateString, Person, Session } from './types'

/**
 * Each participant's net for one session: the sum of their bet nets.
 * Participants who weren't in any bet show 0.
 */
export function sessionNets(session: Session): Map<string, Cents> {
  const nets = new Map<string, Cents>(session.participantIds.map((id) => [id, 0]))
  for (const bet of session.bets) {
    for (const [personId, net] of betNets(bet)) {
      nets.set(personId, (nets.get(personId) ?? 0) + net)
    }
  }
  return nets
}

/** People who were in at least one bet in this session. */
export function bettorsIn(session: Session): Set<string> {
  const ids = new Set<string>()
  for (const bet of session.bets) {
    for (const id of betNets(bet).keys()) ids.add(id)
  }
  return ids
}

export type DateRange =
  | { kind: 'all' }
  | { kind: 'thisYear' }
  | { kind: 'last12Months' }
  | { kind: 'custom'; from?: DateString; to?: DateString }

export interface SessionFilter {
  /** Omit for all activities. */
  activityId?: string
  range: DateRange
}

/** Inclusive start/end dates for a range, relative to `today`. Undefined means open-ended. */
export function resolveRange(range: DateRange, today: DateString): { from?: DateString; to?: DateString } {
  switch (range.kind) {
    case 'all':
      return {}
    case 'thisYear':
      return { from: `${today.slice(0, 4)}-01-01`, to: today }
    case 'last12Months':
      return { from: dayAfterOneYearBefore(today), to: today }
    case 'custom':
      return { from: range.from, to: range.to }
  }
}

/**
 * Start of a 12-month window ending on `date`: same day last year, plus one.
 * 2026-12-31 → 2026-01-01. Feb 29 has no match last year, so it uses Feb 28:
 * 2024-02-29 → 2023-03-01.
 */
function dayAfterOneYearBefore(date: DateString): DateString {
  const [y, m, d] = date.split('-').map(Number)
  const lastDayOfMonth = new Date(Date.UTC(y - 1, m, 0)).getUTCDate()
  const result = new Date(Date.UTC(y - 1, m - 1, Math.min(d, lastDayOfMonth) + 1))
  return result.toISOString().slice(0, 10)
}

export function filterSessions(sessions: Session[], filter: SessionFilter, today: DateString): Session[] {
  const { from, to } = resolveRange(filter.range, today)
  return sessions.filter(
    (s) =>
      (!filter.activityId || s.activityId === filter.activityId) &&
      (!from || s.date >= from) &&
      (!to || s.date <= to),
  )
}

export interface LeaderboardRow {
  personId: string
  name: string
  removed: boolean
  rank: number
  net: Cents
  /** Sessions where they were in at least one bet. */
  played: number
  up: number
  down: number
}

/**
 * Ranked by net, highest first. Only people with at least one recorded bet appear.
 * Ties share a rank (1, 2, 2, 4). Within a tie, sorted by name.
 */
export function leaderboard(sessions: Session[], people: Person[]): LeaderboardRow[] {
  const byId = new Map(people.map((p) => [p.id, p]))
  const totals = new Map<string, { net: Cents; played: number; up: number; down: number }>()

  for (const session of sessions) {
    const nets = sessionNets(session)
    for (const personId of bettorsIn(session)) {
      const net = nets.get(personId) ?? 0
      const t = totals.get(personId) ?? { net: 0, played: 0, up: 0, down: 0 }
      t.net += net
      t.played += 1
      if (net > 0) t.up += 1
      if (net < 0) t.down += 1
      totals.set(personId, t)
    }
  }

  const rows = [...totals].map(([personId, t]) => {
    const person = byId.get(personId)
    return {
      personId,
      name: person?.name ?? 'Unknown',
      removed: !person || person.removedAt !== undefined,
      rank: 0,
      ...t,
    }
  })

  rows.sort((a, b) => b.net - a.net || a.name.localeCompare(b.name))
  rows.forEach((row, i) => {
    row.rank = i > 0 && row.net === rows[i - 1].net ? rows[i - 1].rank : i + 1
  })
  return rows
}

// ── One person ────────────────────────────────────────────────────────────

export interface PersonSession {
  session: Session
  net: Cents
  /** Running total up to and including this session, in date order. */
  cumulative: Cents
}

export interface ActivityLine {
  activityId: string
  net: Cents
  played: number
  up: number
  down: number
}

export interface PersonStats {
  net: Cents
  played: number
  up: number
  down: number
  /** Oldest first: the order the running total builds in. */
  sessions: PersonSession[]
  /** Most played first. */
  byActivity: ActivityLine[]
  /** Their best and worst single session. Undefined if they never won / never lost one. */
  biggestWin?: PersonSession
  worstLoss?: PersonSession
}

/** Everything for a person's page: every session they had a bet in. */
export function personStats(sessions: Session[], personId: string): PersonStats {
  const theirs = sessions
    .filter((s) => bettorsIn(s).has(personId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))

  let running = 0
  const rows: PersonSession[] = theirs.map((session) => {
    const net = sessionNets(session).get(personId) ?? 0
    running += net
    return { session, net, cumulative: running }
  })

  const byActivity = new Map<string, ActivityLine>()
  for (const { session, net } of rows) {
    const line = byActivity.get(session.activityId) ?? { activityId: session.activityId, net: 0, played: 0, up: 0, down: 0 }
    line.net += net
    line.played += 1
    if (net > 0) line.up += 1
    if (net < 0) line.down += 1
    byActivity.set(session.activityId, line)
  }

  // Ties go to the most recent session.
  const best = rows.reduce<PersonSession | undefined>((acc, r) => (r.net > 0 && (!acc || r.net >= acc.net) ? r : acc), undefined)
  const worst = rows.reduce<PersonSession | undefined>((acc, r) => (r.net < 0 && (!acc || r.net <= acc.net) ? r : acc), undefined)

  return {
    net: running,
    played: rows.length,
    up: rows.filter((r) => r.net > 0).length,
    down: rows.filter((r) => r.net < 0).length,
    sessions: rows,
    byActivity: [...byActivity.values()].sort((a, b) => b.played - a.played || b.net - a.net),
    biggestWin: best,
    worstLoss: worst,
  }
}
