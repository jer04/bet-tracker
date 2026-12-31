import { splitEvenly } from './money'
import type { Bet, Cents, H2HBet, PotBet } from './types'

/** Each player's result from one bet, in cents. Pot: out − in. H2H: ± amount. */
export function betNets(bet: Bet): Map<string, Cents> {
  const nets = new Map<string, Cents>()
  if (bet.kind === 'pot') {
    for (const e of bet.entries) {
      nets.set(e.personId, (nets.get(e.personId) ?? 0) + e.out - e.in)
    }
  } else {
    const loserId = bet.playerIds.find((id) => id !== bet.winnerId)!
    nets.set(bet.winnerId, bet.amount)
    nets.set(loserId, -bet.amount)
  }
  return nets
}

export function potTotals(bet: PotBet): { totalIn: Cents; totalOut: Cents; difference: Cents } {
  const totalIn = bet.entries.reduce((sum, e) => sum + e.in, 0)
  const totalOut = bet.entries.reduce((sum, e) => sum + e.out, 0)
  return { totalIn, totalOut, difference: totalOut - totalIn }
}

/** Why a bet can't be saved yet. An empty list means it's valid. */
export function betProblems(bet: Bet): string[] {
  return bet.kind === 'pot' ? potProblems(bet) : h2hProblems(bet)
}

function potProblems(bet: PotBet): string[] {
  const problems: string[] = []
  if (bet.entries.length < 2) problems.push('A pot needs at least 2 players.')
  if (bet.entries.some((e) => !isValidAmount(e.in) || !isValidAmount(e.out))) {
    problems.push('Amounts must be zero or more.')
  }
  const { totalIn, difference } = potTotals(bet)
  if (totalIn === 0) problems.push('Nobody has put anything in.')
  if (difference !== 0) problems.push('Total In must equal Total Out.')
  return problems
}

function h2hProblems(bet: H2HBet): string[] {
  const problems: string[] = []
  const [a, b] = bet.playerIds
  if (!a || !b || a === b) problems.push('Pick two different players.')
  if (!bet.winnerId || !bet.playerIds.includes(bet.winnerId)) problems.push('Pick a winner.')
  if (!isValidAmount(bet.amount) || bet.amount === 0) problems.push('Enter an amount.')
  return problems
}

function isValidAmount(cents: Cents): boolean {
  return Number.isInteger(cents) && cents >= 0
}

/** A new pot with everyone in for the same amount and nothing out yet. */
export function newPotBet(id: string, personIds: string[], buyIn: Cents): PotBet {
  return { kind: 'pot', id, entries: personIds.map((personId) => ({ personId, in: buyIn, out: 0 })) }
}

/** "Everyone in for $X": sets every player's In to the same amount. */
export function setEveryoneIn(bet: PotBet, buyIn: Cents): PotBet {
  return { ...bet, entries: bet.entries.map((e) => ({ ...e, in: buyIn })) }
}

/** One player gets the whole pot; everyone else's Out is zeroed. */
export function winnerTakesAll(bet: PotBet, winnerId: string): PotBet {
  return splitPot(bet, [winnerId])
}

/**
 * Splits the whole pot evenly between the winners; everyone else gets 0.
 * Leftover cents go to the first winner listed. Each Out stays editable afterward.
 */
export function splitPot(bet: PotBet, winnerIds: string[]): PotBet {
  const { totalIn } = potTotals(bet)
  const shares = splitEvenly(totalIn, winnerIds.length)
  const shareFor = new Map(winnerIds.map((id, i) => [id, shares[i]]))
  return { ...bet, entries: bet.entries.map((e) => ({ ...e, out: shareFor.get(e.personId) ?? 0 })) }
}
