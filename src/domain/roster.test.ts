import { describe, expect, it } from 'vitest'
import {
  activeActivities,
  activePeople,
  activityNameProblem,
  addActivity,
  addBetLabel,
  addPerson,
  betLabelProblem,
  moveActivity,
  personNameProblem,
  removeActivity,
  removeBetLabel,
  removePerson,
  renameActivity,
  renameBetLabel,
  updatePerson,
} from './roster'
import type { AppData, Session } from './types'

const now = new Date('2026-12-31T12:00:00Z')

function data(overrides: Partial<AppData> = {}): AppData {
  return {
    version: 1,
    activities: [
      { id: 'poker', name: 'Poker' },
      { id: 'golf', name: 'Golf' },
      { id: 'catan', name: 'Catan' },
    ],
    people: [
      { id: 'ann', name: 'Ann', tags: ['poker', 'golf'] },
      { id: 'bob', name: 'Bob', tags: [] },
    ],
    betLabels: ['Nassau', 'Skins'],
    sessions: [],
    ...overrides,
  }
}

const golfSession: Session = {
  id: 's1',
  date: '2026-05-01',
  activityId: 'golf',
  participantIds: ['ann', 'bob'],
  bets: [{ kind: 'h2h', id: 'b1', playerIds: ['ann', 'bob'], winnerId: 'ann', amount: 500 }],
  createdAt: '',
  updatedAt: '',
}

describe('people', () => {
  it('adds and edits, trimming names', () => {
    let d = addPerson(data(), { id: 'cat', name: '  Cat ', tags: ['catan'] })
    expect(d.people.at(-1)).toEqual({ id: 'cat', name: 'Cat', tags: ['catan'] })
    d = updatePerson(d, 'cat', { name: 'Cathy', tags: [] })
    expect(d.people.at(-1)).toEqual({ id: 'cat', name: 'Cathy', tags: [] })
  })

  it('requires a name that nobody else on the roster has', () => {
    const d = data()
    expect(personNameProblem(d, '   ')).toBe('Enter a name.')
    expect(personNameProblem(d, 'ann')).toBe('Someone on the roster already has that name.')
    expect(personNameProblem(d, 'Ann', 'ann')).toBeNull() // renaming yourself is fine
    expect(personNameProblem(d, 'Cat')).toBeNull()
  })

  it('deletes someone completely if they have no sessions', () => {
    const d = removePerson(data(), 'bob', now)
    expect(d.people.map((p) => p.id)).toEqual(['ann'])
  })

  it('keeps someone with past sessions, marked removed', () => {
    const d = removePerson(data({ sessions: [golfSession] }), 'bob', now)
    expect(d.people.find((p) => p.id === 'bob')).toEqual({
      id: 'bob',
      name: 'Bob',
      tags: [],
      removedAt: '2026-12-31T12:00:00.000Z',
    })
    expect(activePeople(d).map((p) => p.id)).toEqual(['ann'])
  })

  it('frees up a removed person’s name for someone new', () => {
    const d = removePerson(data({ sessions: [golfSession] }), 'bob', now)
    expect(personNameProblem(d, 'Bob')).toBeNull()
  })
})

describe('activities', () => {
  it('adds and renames', () => {
    let d = addActivity(data(), { id: 'darts', name: ' Darts ' })
    d = renameActivity(d, 'darts', 'Darts 501')
    expect(d.activities.at(-1)).toEqual({ id: 'darts', name: 'Darts 501' })
  })

  it('blocks blank and duplicate names', () => {
    expect(activityNameProblem(data(), '')).toBe('Enter a name.')
    expect(activityNameProblem(data(), 'GOLF')).toBe('That activity already exists.')
    expect(activityNameProblem(data(), 'Golf', 'golf')).toBeNull()
  })

  it('deletes an unused activity and takes it off people’s tags', () => {
    const d = removeActivity(data(), 'poker', now)
    expect(d.activities.map((a) => a.id)).toEqual(['golf', 'catan'])
    expect(d.people[0].tags).toEqual(['golf'])
  })

  it('keeps an activity past sessions use, marked removed', () => {
    const d = removeActivity(data({ sessions: [golfSession] }), 'golf', now)
    expect(d.activities.find((a) => a.id === 'golf')?.removedAt).toBe('2026-12-31T12:00:00.000Z')
    expect(activeActivities(d).map((a) => a.id)).toEqual(['poker', 'catan'])
    expect(d.people[0].tags).toEqual(['poker'])
  })

  it('moves up and down, staying in bounds', () => {
    const order = (d: AppData) => d.activities.map((a) => a.id)
    expect(order(moveActivity(data(), 'golf', -1))).toEqual(['golf', 'poker', 'catan'])
    expect(order(moveActivity(data(), 'golf', 1))).toEqual(['poker', 'catan', 'golf'])
    expect(order(moveActivity(data(), 'poker', -1))).toEqual(['poker', 'golf', 'catan'])
    expect(order(moveActivity(data(), 'catan', 1))).toEqual(['poker', 'golf', 'catan'])
  })

  it('moves past removed activities as if they were not there', () => {
    const d = removeActivity(data({ sessions: [golfSession] }), 'golf', now)
    expect(activeActivities(moveActivity(d, 'catan', -1)).map((a) => a.id)).toEqual(['catan', 'poker'])
  })
})

describe('bet labels', () => {
  it('adds, renames and removes', () => {
    let d = addBetLabel(data(), ' Wolf ')
    expect(d.betLabels).toEqual(['Nassau', 'Skins', 'Wolf'])
    d = renameBetLabel(d, 1, 'Skins (carryover)')
    d = removeBetLabel(d, 0)
    expect(d.betLabels).toEqual(['Skins (carryover)', 'Wolf'])
  })

  it('blocks blank and duplicate labels', () => {
    expect(betLabelProblem(data(), ' ')).toBe('Enter a label.')
    expect(betLabelProblem(data(), 'skins')).toBe('That label already exists.')
    expect(betLabelProblem(data(), 'Skins', 1)).toBeNull()
  })
})
