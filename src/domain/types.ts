/**
 * Core data model. Everything the app stores lives in one AppData object,
 * which is what gets saved locally and synced to the Gist.
 *
 * Money is always whole cents (integers) so totals never drift by a cent.
 * $10.00 is stored as 1000.
 */

export type Cents = number

/** ISO calendar date, e.g. "2026-12-31". No time or timezone. */
export type DateString = string

export interface Activity {
  id: string
  name: string
  /**
   * Set when an activity that past sessions use is removed. It's hidden from
   * pickers but past sessions still show its name. Unused activities are deleted outright.
   */
  removedAt?: string
}

export interface Person {
  id: string
  name: string
  /** Activity ids. Tagged people float to the top of the picker for that activity. */
  tags: string[]
  /**
   * Set when the person is deleted from the roster. Their record is kept so
   * past sessions and the all-time leaderboard still show their name, marked "removed".
   */
  removedAt?: string
}

/** One player's line in a pot bet. Net = out − in. */
export interface PotEntry {
  personId: string
  in: Cents
  out: Cents
}

export interface PotBet {
  kind: 'pot'
  id: string
  /** Optional label, e.g. "Skins" or "Poker Cash Game". */
  label?: string
  entries: PotEntry[]
}

export interface H2HBet {
  kind: 'h2h'
  id: string
  label?: string
  playerIds: [string, string]
  winnerId: string
  /** What the loser pays the winner. */
  amount: Cents
}

export type Bet = PotBet | H2HBet

export interface Session {
  id: string
  date: DateString
  activityId: string
  participantIds: string[]
  notes?: string
  bets: Bet[]
  createdAt: string
  updatedAt: string
}

export interface AppData {
  /** Schema version, so older saved data can be migrated later. */
  version: 1
  activities: Activity[]
  people: Person[]
  /** Suggestions for bet labels. Editable. */
  betLabels: string[]
  sessions: Session[]
}
