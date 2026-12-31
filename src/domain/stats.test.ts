import { describe, expect, it } from 'vitest'
import { filterSessions, leaderboard, personStats, resolveRange, sessionNets } from './stats'
import type { Bet, Person, Session } from './types'

let nextId = 0
const session = (date: string, activityId: string, participantIds: string[], bets: Bet[]): Session => ({
  id: `s${++nextId}`,
  date,
  activityId,
  participantIds,
  bets,
  createdAt: '',
  updatedAt: '',
})

const pot = (entries: Record<string, [number, number]>): Bet => ({
  kind: 'pot',
  id: `b${++nextId}`,
  entries: Object.entries(entries).map(([personId, [inC, out]]) => ({ personId, in: inC, out })),
})

const h2h = (winnerId: string, loserId: string, amount: number): Bet => ({
  kind: 'h2h',
  id: `b${++nextId}`,
  playerIds: [winnerId, loserId],
  winnerId,
  amount,
})

const people: Person[] = [
  { id: 'ann', name: 'Ann', tags: [] },
  { id: 'bob', name: 'Bob', tags: [] },
  { id: 'cat', name: 'Cat', tags: [] },
  { id: 'dan', name: 'Dan', tags: [], removedAt: '2026-06-01T00:00:00Z' },
]

describe('sessionNets', () => {
  it('sums every bet in the session', () => {
    const s = session('2026-05-01', 'golf', ['ann', 'bob', 'cat'], [
      pot({ ann: [1000, 3000], bob: [1000, 0], cat: [1000, 0] }),
      h2h('bob', 'ann', 500),
    ])
    expect(Object.fromEntries(sessionNets(s))).toEqual({ ann: 1500, bob: -500, cat: -1000 })
  })

  it('shows $0 for a participant who was in no bet', () => {
    const s = session('2026-05-01', 'golf', ['ann', 'bob', 'cat'], [h2h('ann', 'bob', 500)])
    expect(sessionNets(s).get('cat')).toBe(0)
  })
})

describe('leaderboard', () => {
  it('ranks by lifetime net and counts sessions up and down', () => {
    const sessions = [
      session('2026-01-10', 'poker', ['ann', 'bob'], [pot({ ann: [2000, 4000], bob: [2000, 0] })]),
      session('2026-02-10', 'poker', ['ann', 'bob'], [pot({ ann: [2000, 1000], bob: [2000, 3000] })]),
      session('2026-03-10', 'golf', ['ann', 'bob'], [h2h('ann', 'bob', 500)]),
    ]
    const rows = leaderboard(sessions, people)
    expect(rows.map((r) => [r.name, r.rank, r.net, r.played, r.up, r.down])).toEqual([
      ['Ann', 1, 1500, 3, 2, 1],
      ['Bob', 2, -1500, 3, 1, 2],
    ])
  })

  it('a break-even session counts as played but neither up nor down', () => {
    const sessions = [
      session('2026-01-10', 'poker', ['ann', 'bob'], [pot({ ann: [2000, 2000], bob: [2000, 2000] })]),
    ]
    expect(leaderboard(sessions, people)[0]).toMatchObject({ played: 1, up: 0, down: 0 })
  })

  it('leaves out people who never had a bet', () => {
    const sessions = [session('2026-01-10', 'golf', ['ann', 'bob', 'cat'], [h2h('ann', 'bob', 500)])]
    expect(leaderboard(sessions, people).map((r) => r.name)).toEqual(['Ann', 'Bob'])
  })

  it('ties share a rank and the next rank is skipped', () => {
    const sessions = [
      session('2026-01-10', 'poker', ['ann', 'bob', 'cat', 'dan'], [
        pot({ ann: [1000, 2000], bob: [1000, 2000], cat: [1000, 0], dan: [1000, 0] }),
      ]),
    ]
    expect(leaderboard(sessions, people).map((r) => [r.name, r.rank])).toEqual([
      ['Ann', 1],
      ['Bob', 1],
      ['Cat', 3],
      ['Dan', 3],
    ])
  })

  it('keeps removed people on the board, marked removed', () => {
    const sessions = [session('2026-01-10', 'golf', ['ann', 'dan'], [h2h('dan', 'ann', 500)])]
    expect(leaderboard(sessions, people)[0]).toMatchObject({ name: 'Dan', removed: true, net: 500 })
  })
})

describe('date ranges and filters', () => {
  const today = '2026-12-31'

  it('resolves each preset', () => {
    expect(resolveRange({ kind: 'all' }, today)).toEqual({})
    expect(resolveRange({ kind: 'thisYear' }, today)).toEqual({ from: '2026-01-01', to: today })
    expect(resolveRange({ kind: 'last12Months' }, today)).toEqual({ from: '2026-01-01', to: today })
    expect(resolveRange({ kind: 'last12Months' }, '2026-06-15')).toEqual({ from: '2025-06-16', to: '2026-06-15' })
    expect(resolveRange({ kind: 'last12Months' }, '2024-02-29')).toEqual({ from: '2023-03-01', to: '2024-02-29' })
    expect(resolveRange({ kind: 'last12Months' }, '2025-02-28')).toEqual({ from: '2024-02-29', to: '2025-02-28' })
  })

  it('filters by activity and by inclusive date range', () => {
    const a = session('2025-12-31', 'poker', [], [])
    const b = session('2026-01-01', 'poker', [], [])
    const c = session('2026-07-04', 'golf', [], [])
    const all = [a, b, c]
    expect(filterSessions(all, { range: { kind: 'thisYear' } }, today)).toEqual([b, c])
    expect(filterSessions(all, { activityId: 'poker', range: { kind: 'all' } }, today)).toEqual([a, b])
    expect(
      filterSessions(all, { range: { kind: 'custom', from: '2025-12-31', to: '2026-01-01' } }, today),
    ).toEqual([a, b])
  })
})

describe('personStats', () => {
  const sessions = [
    session('2026-03-01', 'golf', ['ann', 'bob'], [h2h('ann', 'bob', 1500)]),
    session('2026-01-10', 'poker', ['ann', 'bob', 'cat'], [pot({ ann: [2000, 0], bob: [2000, 4000], cat: [2000, 2000] })]),
    session('2026-02-01', 'poker', ['ann', 'bob'], [pot({ ann: [2000, 2500], bob: [2000, 1500] })]),
    session('2026-04-01', 'poker', ['bob', 'cat'], [h2h('cat', 'bob', 100)]), // Ann not in it
  ]
  const ann = personStats(sessions, 'ann')

  it('totals their record across sessions they bet in', () => {
    expect(ann).toMatchObject({ net: 0, played: 3, up: 2, down: 1 })
  })

  it('builds the running total oldest first', () => {
    expect(ann.sessions.map((s) => [s.session.date, s.net, s.cumulative])).toEqual([
      ['2026-01-10', -2000, -2000],
      ['2026-02-01', 500, -1500],
      ['2026-03-01', 1500, 0],
    ])
  })

  it('breaks it down by activity, most played first', () => {
    expect(ann.byActivity).toEqual([
      { activityId: 'poker', net: -1500, played: 2, up: 1, down: 1 },
      { activityId: 'golf', net: 1500, played: 1, up: 1, down: 0 },
    ])
  })

  it('finds their best and worst session', () => {
    expect(ann.biggestWin?.session.date).toBe('2026-03-01')
    expect(ann.worstLoss?.session.date).toBe('2026-01-10')
  })

  it('has no worst loss for someone who never lost', () => {
    const cat = personStats(sessions, 'cat')
    expect(cat.worstLoss).toBeUndefined()
    expect(cat.biggestWin?.net).toBe(100)
  })

  it('is empty for someone with no bets', () => {
    expect(personStats(sessions, 'nobody')).toMatchObject({ net: 0, played: 0, sessions: [], byActivity: [] })
  })
})
