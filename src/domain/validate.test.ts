import { describe, expect, it } from 'vitest'
import { seedData } from './seed'
import type { AppData } from './types'
import { appDataProblems } from './validate'

function good(): AppData {
  return {
    ...seedData(() => 'poker'),
    activities: [{ id: 'poker', name: 'Poker' }],
    people: [
      { id: 'ann', name: 'Ann', tags: [] },
      { id: 'bob', name: 'Bob', tags: [], removedAt: '2026-01-01T00:00:00Z' },
    ],
    sessions: [
      {
        id: 's1',
        date: '2026-12-31',
        activityId: 'poker',
        participantIds: ['ann', 'bob'],
        bets: [
          { kind: 'pot', id: 'b1', entries: [{ personId: 'ann', in: 2000, out: 4000 }, { personId: 'bob', in: 2000, out: 0 }] },
          { kind: 'h2h', id: 'b2', playerIds: ['ann', 'bob'], winnerId: 'bob', amount: 500 },
        ],
        createdAt: '2026-12-31T20:00:00Z',
        updatedAt: '2026-12-31T20:00:00Z',
      },
    ],
  }
}

describe('appDataProblems', () => {
  it('accepts a real export', () => {
    expect(appDataProblems(JSON.parse(JSON.stringify(good())))).toEqual([])
  })

  it('rejects things that aren’t Bet Tracker files', () => {
    for (const v of [null, [], 'hi', { foo: 1 }, { version: 1, people: [] }]) {
      expect(appDataProblems(v)).toEqual(['This isn’t a Bet Tracker file.'])
    }
  })

  it('names a newer version', () => {
    expect(appDataProblems({ ...good(), version: 2 })).toEqual(['This file is from a different version of the app (version 2).'])
  })

  it('catches sessions pointing at people or activities that aren’t there', () => {
    const d = good()
    d.people = d.people.filter((p) => p.id !== 'bob')
    d.sessions[0].activityId = 'golf'
    const problems = appDataProblems(d)
    expect(problems).toContain('Session 1 uses an activity that isn’t in the file.')
    expect(problems).toContain('Session 1 includes someone who isn’t in the file.')
  })

  it('catches an unbalanced pot', () => {
    const d = good()
    const pot = d.sessions[0].bets[0]
    if (pot.kind === 'pot') pot.entries[0].out = 9999
    expect(appDataProblems(d)).toEqual(['Session 1, bet 1: Total In must equal Total Out.'])
  })

  it('keeps a long list of problems short', () => {
    const d = good()
    d.sessions = Array.from({ length: 8 }, () => ({ ...d.sessions[0], date: 'nope' }))
    const problems = appDataProblems(d)
    expect(problems).toHaveLength(6)
    expect(problems.at(-1)).toBe('…and 3 more.')
  })
})
