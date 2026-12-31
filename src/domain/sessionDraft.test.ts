import { describe, expect, it } from 'vitest'
import {
  addBet,
  addToPot,
  centsToInput,
  draftNets,
  draftProblems,
  draftToSession,
  emptyDraft,
  pickerOrder,
  removeFromPot,
  saveSession,
  sessionToDraft,
  setBuyIn,
  setEntryIn,
  setEntryOut,
  setParticipants,
  switchKind,
  toggleWinner,
  updateBet,
  type H2HDraft,
  type PotDraft,
  type SessionDraft,
} from './sessionDraft'
import type { AppData } from './types'

let n = 0
const newId = () => `id${++n}`

const data: AppData = {
  version: 1,
  activities: [
    { id: 'poker', name: 'Poker' },
    { id: 'golf', name: 'Golf' },
  ],
  people: [
    { id: 'ann', name: 'Ann', tags: ['golf'] },
    { id: 'bob', name: 'Bob', tags: ['poker'] },
    { id: 'cat', name: 'Cat', tags: ['poker'] },
    { id: 'dan', name: 'Dan', tags: [], removedAt: '2026-01-01T00:00:00Z' },
  ],
  betLabels: [],
  sessions: [],
}

/** A poker night: Ann, Bob, Cat all in for $20. */
function pokerNight(): SessionDraft {
  let d = emptyDraft('2026-12-31', newId)
  d = { ...d, activityId: 'poker' }
  d = updateBet(d, d.bets[0].id, (b) => setBuyIn(b as PotDraft, '20'))
  return setParticipants(d, ['ann', 'bob', 'cat'])
}

const pot = (d: SessionDraft, i = 0) => d.bets[i] as PotDraft
const outs = (b: PotDraft) => Object.fromEntries(b.entries.map((e) => [e.personId, e.outText]))
const ins = (b: PotDraft) => Object.fromEntries(b.entries.map((e) => [e.personId, e.inText]))

describe('players joining and leaving', () => {
  it('new players join every pot at its buy-in', () => {
    const d = pokerNight()
    expect(ins(pot(d))).toEqual({ ann: '20', bob: '20', cat: '20' })
  })

  it('a player taken out of the session leaves every bet', () => {
    let d = pokerNight()
    d = { ...d, bets: [...d.bets, { ...switchKind(d.bets[0], 'h2h', []), id: 'h' } as H2HDraft] }
    d = updateBet(d, 'h', (b) => ({ ...(b as H2HDraft), playerIds: ['ann', 'bob'], winnerId: 'bob' }))
    d = setParticipants(d, ['ann', 'cat'])
    expect(pot(d).entries.map((e) => e.personId)).toEqual(['ann', 'cat'])
    expect(d.bets[1]).toMatchObject({ playerIds: ['ann', ''], winnerId: '' })
  })
})

describe('pot shortcuts', () => {
  it('changing the buy-in resets everyone’s In', () => {
    let d = pokerNight()
    d = updateBet(d, pot(d).id, (b) => setEntryIn(b as PotDraft, 'bob', '40')) // rebuy
    d = updateBet(d, pot(d).id, (b) => setBuyIn(b as PotDraft, '25'))
    expect(ins(pot(d))).toEqual({ ann: '25', bob: '25', cat: '25' })
  })

  it('one winner takes the whole pot', () => {
    const b = toggleWinner(pot(pokerNight()), 'cat')
    expect(outs(b)).toEqual({ ann: '0', bob: '0', cat: '60' })
  })

  it('two winners split it, leftover cent to the one listed first', () => {
    let b = setEntryIn(pot(pokerNight()), 'ann', '20.01')
    b = toggleWinner(b, 'cat')
    b = toggleWinner(b, 'bob')
    // $60.01 split two ways: Bob is listed before Cat, so Bob gets the extra cent.
    expect(outs(b)).toEqual({ ann: '0', bob: '30.01', cat: '30' })
  })

  it('a rebuy after picking winners re-splits the pot', () => {
    let b = toggleWinner(pot(pokerNight()), 'ann')
    b = setEntryIn(b, 'bob', '40')
    expect(outs(b)).toEqual({ ann: '80', bob: '0', cat: '0' })
  })

  it('typing an Out by hand stops the automatic split', () => {
    let b = toggleWinner(pot(pokerNight()), 'ann')
    b = setEntryOut(b, 'ann', '50')
    b = setEntryOut(b, 'bob', '10')
    expect(b.winnerIds).toEqual([])
    b = setEntryIn(b, 'cat', '30')
    expect(outs(b)).toEqual({ ann: '50', bob: '10', cat: '0' })
  })

  it('unmarking the last winner clears the Outs', () => {
    let b = toggleWinner(pot(pokerNight()), 'ann')
    b = toggleWinner(b, 'ann')
    expect(outs(b)).toEqual({ ann: '', bob: '', cat: '' })
  })

  it('players can be taken out of one bet and put back', () => {
    let b = removeFromPot(pot(pokerNight()), 'bob')
    expect(b.entries.map((e) => e.personId)).toEqual(['ann', 'cat'])
    b = addToPot(b, 'bob')
    expect(ins(b)).toEqual({ ann: '20', cat: '20', bob: '20' })
  })
})

describe('checking a draft', () => {
  it('lists what’s missing on a blank session', () => {
    expect(draftProblems(emptyDraft('2026-12-31', newId), data)).toEqual([
      'Pick an activity.',
      'Pick at least 2 players.',
      'A pot needs at least 2 players.',
      'Nobody has put anything in.',
    ])
  })

  it('blocks a pot that doesn’t balance, and allows it once it does', () => {
    let d = pokerNight()
    d = updateBet(d, pot(d).id, (b) => setEntryOut(b as PotDraft, 'ann', '50'))
    expect(draftProblems(d, data)).toEqual(['Total In must equal Total Out.'])
    d = updateBet(d, pot(d).id, (b) => setEntryOut(b as PotDraft, 'bob', '10'))
    expect(draftProblems(d, data)).toEqual([])
  })

  it('names the player whose amount is unreadable', () => {
    const night = pokerNight()
    const d = updateBet(night, pot(night).id, (b) => setEntryIn(b as PotDraft, 'bob', '2o'))
    expect(draftProblems(d, data)).toContain('Bob’s In isn’t a valid amount.')
  })

  it('numbers problems when there are several bets', () => {
    let d = toggleWinnerIn(pokerNight(), 'ann')
    d = addBet(d, 'second')
    expect(draftProblems(d, data)).toEqual(['Bet 2: Total In must equal Total Out.'])
  })

  it('checks head-to-head bets', () => {
    let d = pokerNight()
    d = updateBet(d, pot(d).id, (b) => switchKind(b, 'h2h', d.participantIds))
    expect(draftProblems(d, data)).toEqual(['Pick two different players.', 'Pick a winner.', 'Enter an amount.'])
    d = updateBet(d, d.bets[0].id, (b) => ({ ...(b as H2HDraft), playerIds: ['ann', 'bob'], winnerId: 'ann', amountText: '5' }))
    expect(draftProblems(d, data)).toEqual([])
  })
})

function toggleWinnerIn(d: SessionDraft, personId: string): SessionDraft {
  return updateBet(d, d.bets[0].id, (b) => toggleWinner(b as PotDraft, personId))
}

describe('running nets', () => {
  it('adds up every bet so far, even before it balances', () => {
    let d = toggleWinnerIn(pokerNight(), 'cat')
    d = addBet(d, 'h')
    d = updateBet(d, 'h', (b) => ({
      ...switchKind(b, 'h2h', []),
      playerIds: ['ann', 'bob'],
      winnerId: 'ann',
      amountText: '5',
    }) as H2HDraft)
    expect(Object.fromEntries(draftNets(d))).toEqual({ ann: -1500, bob: -2500, cat: 4000 })
  })
})

describe('saving', () => {
  it('turns a valid draft into a session and back again', () => {
    let d = toggleWinnerIn(pokerNight(), 'cat')
    d = { ...d, notes: '  Late game  ' }
    const now = new Date('2026-12-31T23:00:00Z')
    const session = draftToSession(d, data, now, () => 'sess')
    expect(session).toMatchObject({
      id: 'sess',
      date: '2026-12-31',
      activityId: 'poker',
      participantIds: ['ann', 'bob', 'cat'],
      notes: 'Late game',
      createdAt: '2026-12-31T23:00:00.000Z',
    })
    expect(session.bets[0]).toMatchObject({
      kind: 'pot',
      entries: [
        { personId: 'ann', in: 2000, out: 0 },
        { personId: 'bob', in: 2000, out: 0 },
        { personId: 'cat', in: 2000, out: 6000 },
      ],
    })

    const editing = sessionToDraft(session)
    expect(pot(editing).buyInText).toBe('20')
    expect(draftToSession(editing, data, new Date('2027-01-02T00:00:00Z'), newId)).toMatchObject({
      id: 'sess',
      createdAt: '2026-12-31T23:00:00.000Z',
      updatedAt: '2027-01-02T00:00:00.000Z',
      bets: session.bets,
    })
  })

  it('adds a new session and replaces an edited one', () => {
    const s = draftToSession(toggleWinnerIn(pokerNight(), 'cat'), data, new Date(), () => 's1')
    let d = saveSession(data, s)
    d = saveSession(d, { ...s, notes: 'edited' })
    expect(d.sessions).toHaveLength(1)
    expect(d.sessions[0].notes).toBe('edited')
  })
})

describe('helpers', () => {
  it('centsToInput drops .00 but keeps real cents', () => {
    expect(centsToInput(2000)).toBe('20')
    expect(centsToInput(1250)).toBe('12.50')
    expect(centsToInput(1)).toBe('0.01')
    expect(centsToInput(0)).toBe('0')
  })

  it('pickerOrder puts people tagged with the activity first and hides removed people', () => {
    expect(pickerOrder(data.people, 'poker').map((p) => p.name)).toEqual(['Bob', 'Cat', 'Ann'])
    expect(pickerOrder(data.people, 'golf').map((p) => p.name)).toEqual(['Ann', 'Bob', 'Cat'])
    expect(pickerOrder(data.people, '').map((p) => p.name)).toEqual(['Ann', 'Bob', 'Cat'])
  })
})
