import { describe, expect, it } from 'vitest'
import {
  betNets,
  betProblems,
  newPotBet,
  potTotals,
  setEveryoneIn,
  splitPot,
  winnerTakesAll,
} from './bets'
import type { H2HBet, PotBet } from './types'

const pot = (entries: [string, number, number][]): PotBet => ({
  kind: 'pot',
  id: 'b1',
  entries: entries.map(([personId, inC, out]) => ({ personId, in: inC, out })),
})

const h2h = (overrides: Partial<H2HBet> = {}): H2HBet => ({
  kind: 'h2h',
  id: 'b2',
  playerIds: ['ann', 'bob'],
  winnerId: 'ann',
  amount: 2000,
  ...overrides,
})

describe('betNets', () => {
  it('pot: net is out minus in', () => {
    const nets = betNets(pot([['ann', 2000, 5000], ['bob', 2000, 0], ['cat', 1000, 0]]))
    expect(Object.fromEntries(nets)).toEqual({ ann: 3000, bob: -2000, cat: -1000 })
  })

  it('pot: nets always sum to zero when balanced', () => {
    const nets = betNets(pot([['ann', 4000, 1500], ['bob', 2000, 4500]]))
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0)
  })

  it('h2h: winner gains the amount, loser pays it', () => {
    expect(Object.fromEntries(betNets(h2h()))).toEqual({ ann: 2000, bob: -2000 })
    expect(Object.fromEntries(betNets(h2h({ winnerId: 'bob' })))).toEqual({ ann: -2000, bob: 2000 })
  })
})

describe('betProblems', () => {
  it('accepts a balanced pot', () => {
    expect(betProblems(pot([['ann', 2000, 4000], ['bob', 2000, 0]]))).toEqual([])
  })

  it('blocks a pot that does not balance', () => {
    expect(betProblems(pot([['ann', 2000, 3000], ['bob', 2000, 0]]))).toContain(
      'Total In must equal Total Out.',
    )
  })

  it('blocks an empty pot and a one-player pot', () => {
    expect(betProblems(pot([['ann', 0, 0], ['bob', 0, 0]]))).toContain('Nobody has put anything in.')
    expect(betProblems(pot([['ann', 1000, 1000]]))).toContain('A pot needs at least 2 players.')
  })

  it('blocks negative or fractional cents', () => {
    expect(betProblems(pot([['ann', -100, 0], ['bob', 100, 0]]))).toContain('Amounts must be zero or more.')
    expect(betProblems(pot([['ann', 1.5, 1.5], ['bob', 0, 0]]))).toContain('Amounts must be zero or more.')
  })

  it('accepts a valid h2h and rejects bad ones', () => {
    expect(betProblems(h2h())).toEqual([])
    expect(betProblems(h2h({ playerIds: ['ann', 'ann'] }))).toContain('Pick two different players.')
    expect(betProblems(h2h({ winnerId: 'cat' }))).toContain('Pick a winner.')
    expect(betProblems(h2h({ playerIds: ['', ''], winnerId: '' }))).toContain('Pick a winner.')
    expect(betProblems(h2h({ amount: 0 }))).toContain('Enter an amount.')
  })
})

describe('pot shortcuts', () => {
  it('newPotBet puts everyone in for the same amount', () => {
    const bet = newPotBet('b', ['ann', 'bob', 'cat'], 2000)
    expect(potTotals(bet)).toEqual({ totalIn: 6000, totalOut: 0, difference: -6000 })
  })

  it('setEveryoneIn resets every In, e.g. after a rebuy was entered', () => {
    const bet = setEveryoneIn(pot([['ann', 4000, 0], ['bob', 2000, 0]]), 2500)
    expect(bet.entries.map((e) => e.in)).toEqual([2500, 2500])
  })

  it('winnerTakesAll gives the whole pot to one player and balances it', () => {
    const bet = winnerTakesAll(pot([['ann', 2000, 700], ['bob', 4000, 300], ['cat', 2000, 0]]), 'bob')
    expect(bet.entries.map((e) => e.out)).toEqual([0, 8000, 0])
    expect(betProblems(bet)).toEqual([])
  })

  it('splitPot splits evenly with leftover cents to the first winner listed', () => {
    const bet = splitPot(pot([['ann', 1000, 0], ['bob', 1000, 0], ['cat', 1001, 0]]), ['cat', 'ann'])
    expect(Object.fromEntries(bet.entries.map((e) => [e.personId, e.out]))).toEqual({
      ann: 1500,
      bob: 0,
      cat: 1501,
    })
    expect(betProblems(bet)).toEqual([])
  })

  it('does not modify the original bet', () => {
    const original = pot([['ann', 2000, 0], ['bob', 2000, 0]])
    winnerTakesAll(original, 'ann')
    expect(original.entries.map((e) => e.out)).toEqual([0, 0])
  })
})
