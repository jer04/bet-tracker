import { describe, expect, it } from 'vitest'
import { deleteSession, newestFirst, sessionResults, sessionStakes } from './sessions'
import type { AppData, Session } from './types'

const session = (id: string, date: string, createdAt: string, bets: Session['bets'] = []): Session => ({
  id,
  date,
  activityId: 'poker',
  participantIds: ['ann', 'bob', 'cat'],
  bets,
  createdAt,
  updatedAt: createdAt,
})

describe('newestFirst', () => {
  it('sorts by date, then by when it was recorded', () => {
    const list = [
      session('a', '2026-01-05', '2026-01-05T10:00:00Z'),
      session('b', '2026-03-01', '2026-03-01T10:00:00Z'),
      session('c', '2026-01-05', '2026-01-06T09:00:00Z'),
    ]
    expect(newestFirst(list).map((s) => s.id)).toEqual(['b', 'c', 'a'])
    expect(list.map((s) => s.id)).toEqual(['a', 'b', 'c']) // original untouched
  })
})

describe('deleteSession', () => {
  it('removes only that session', () => {
    const data: AppData = {
      version: 1,
      activities: [],
      people: [],
      betLabels: [],
      sessions: [session('a', '2026-01-01', ''), session('b', '2026-01-02', '')],
    }
    expect(deleteSession(data, 'a').sessions.map((s) => s.id)).toEqual(['b'])
  })
})

describe('results and stakes', () => {
  const s = session('x', '2026-01-01', '', [
    {
      kind: 'pot',
      id: 'p',
      entries: [
        { personId: 'ann', in: 2000, out: 0 },
        { personId: 'bob', in: 4000, out: 2000 },
        { personId: 'cat', in: 2000, out: 6000 },
      ],
    },
    { kind: 'h2h', id: 'h', playerIds: ['ann', 'bob'], winnerId: 'ann', amount: 500 },
  ])

  it('lists results biggest winner first', () => {
    expect(sessionResults(s)).toEqual([
      { personId: 'cat', net: 4000 },
      { personId: 'ann', net: -1500 },
      { personId: 'bob', net: -2500 },
    ])
  })

  it('adds up money in play', () => {
    expect(sessionStakes(s)).toBe(8500)
  })
})
