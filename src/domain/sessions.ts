import { sessionNets } from './stats'
import type { AppData, Cents, Session } from './types'

/** Newest date first; sessions on the same day, most recently recorded first. */
export function newestFirst(sessions: Session[]): Session[] {
  return [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function deleteSession(data: AppData, id: string): AppData {
  return { ...data, sessions: data.sessions.filter((s) => s.id !== id) }
}

/** Each player's result for the session, biggest winner first. Ties keep the order they played in. */
export function sessionResults(session: Session): { personId: string; net: Cents }[] {
  return [...sessionNets(session)].map(([personId, net]) => ({ personId, net })).sort((a, b) => b.net - a.net)
}

/** Total money in play: everything put into pots, plus H2H amounts. */
export function sessionStakes(session: Session): Cents {
  return session.bets.reduce(
    (sum, b) => sum + (b.kind === 'pot' ? b.entries.reduce((s, e) => s + e.in, 0) : b.amount),
    0,
  )
}
