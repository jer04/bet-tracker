import { betProblems } from './bets'
import { parseDollars, splitEvenly } from './money'
import { activeActivities } from './roster'
import type { AppData, Bet, Cents, DateString, Person, Session } from './types'

/**
 * A session while it's being filled in. Amounts are kept as the text typed
 * (so "12." or "" can sit in a field mid-edit) and only turned into cents
 * when the session is saved. Every function returns a new draft.
 */

export interface PotEntryDraft {
  personId: string
  inText: string
  outText: string
}

export interface PotDraft {
  kind: 'pot'
  id: string
  label: string
  /** The "everyone in for $X" amount. Changing it resets every player's In. */
  buyInText: string
  entries: PotEntryDraft[]
  /**
   * Players marked as winners. While any are marked, the pot is split between
   * them automatically. Typing an Out by hand clears this (manual mode).
   */
  winnerIds: string[]
}

export interface H2HDraft {
  kind: 'h2h'
  id: string
  label: string
  /** '' for a slot not picked yet. */
  playerIds: [string, string]
  winnerId: string
  amountText: string
}

export type BetDraft = PotDraft | H2HDraft

export interface SessionDraft {
  /** Set when editing a saved session. */
  sessionId?: string
  createdAt?: string
  date: DateString
  activityId: string
  participantIds: string[]
  notes: string
  bets: BetDraft[]
}

// ── Creating ──────────────────────────────────────────────────────────────

export function emptyDraft(today: DateString, newId: () => string): SessionDraft {
  return { date: today, activityId: '', participantIds: [], notes: '', bets: [newPot(newId(), [], '')] }
}

export function newPot(id: string, personIds: string[], buyInText: string): PotDraft {
  return {
    kind: 'pot',
    id,
    label: '',
    buyInText,
    entries: personIds.map((personId) => ({ personId, inText: buyInText, outText: '' })),
    winnerIds: [],
  }
}

function newH2H(id: string, label: string): H2HDraft {
  return { kind: 'h2h', id, label, playerIds: ['', ''], winnerId: '', amountText: '' }
}

/** A new bet with every session player in it, using the last pot's buy-in as a starting point. */
export function addBet(draft: SessionDraft, id: string): SessionDraft {
  const lastPot = [...draft.bets].reverse().find((b): b is PotDraft => b.kind === 'pot')
  return { ...draft, bets: [...draft.bets, newPot(id, draft.participantIds, lastPot?.buyInText ?? '')] }
}

export function removeBet(draft: SessionDraft, betId: string): SessionDraft {
  return { ...draft, bets: draft.bets.filter((b) => b.id !== betId) }
}

export function updateBet(draft: SessionDraft, betId: string, change: (bet: BetDraft) => BetDraft): SessionDraft {
  return { ...draft, bets: draft.bets.map((b) => (b.id === betId ? change(b) : b)) }
}

/** Switches between Pot and H2H, keeping the label. */
export function switchKind(bet: BetDraft, kind: BetDraft['kind'], participantIds: string[]): BetDraft {
  if (bet.kind === kind) return bet
  return kind === 'h2h' ? newH2H(bet.id, bet.label) : { ...newPot(bet.id, participantIds, ''), label: bet.label }
}

// ── Session players ───────────────────────────────────────────────────────

/**
 * Sets who played. New players join every pot (in for that pot's buy-in);
 * players taken out leave every bet they were in.
 */
export function setParticipants(draft: SessionDraft, participantIds: string[]): SessionDraft {
  const added = participantIds.filter((id) => !draft.participantIds.includes(id))
  const removed = new Set(draft.participantIds.filter((id) => !participantIds.includes(id)))

  const bets = draft.bets.map((bet): BetDraft => {
    if (bet.kind === 'h2h') {
      if (!bet.playerIds.some((id) => removed.has(id))) return bet
      const playerIds = bet.playerIds.map((id) => (removed.has(id) ? '' : id)) as [string, string]
      return { ...bet, playerIds, winnerId: removed.has(bet.winnerId) ? '' : bet.winnerId }
    }
    const kept = bet.entries.filter((e) => !removed.has(e.personId))
    const joined = added.map((personId) => ({ personId, inText: bet.buyInText, outText: '' }))
    return resplit({ ...bet, entries: [...kept, ...joined], winnerIds: bet.winnerIds.filter((id) => !removed.has(id)) })
  })

  return { ...draft, participantIds, bets }
}

// ── Pot edits ─────────────────────────────────────────────────────────────

export function setBuyIn(bet: PotDraft, buyInText: string): PotDraft {
  return resplit({ ...bet, buyInText, entries: bet.entries.map((e) => ({ ...e, inText: buyInText })) })
}

export function setEntryIn(bet: PotDraft, personId: string, inText: string): PotDraft {
  return resplit({ ...bet, entries: bet.entries.map((e) => (e.personId === personId ? { ...e, inText } : e)) })
}

/** Typing an Out by hand switches the pot to manual: winners are no longer auto-split. */
export function setEntryOut(bet: PotDraft, personId: string, outText: string): PotDraft {
  return {
    ...bet,
    winnerIds: [],
    entries: bet.entries.map((e) => (e.personId === personId ? { ...e, outText } : e)),
  }
}

/**
 * Marks or unmarks a winner. One winner takes the whole pot; several split it
 * evenly, with any leftover cent going to whoever is listed first.
 */
export function toggleWinner(bet: PotDraft, personId: string): PotDraft {
  const marked = bet.winnerIds.includes(personId)
    ? bet.winnerIds.filter((id) => id !== personId)
    : [...bet.winnerIds, personId]
  if (marked.length === 0) {
    return { ...bet, winnerIds: [], entries: bet.entries.map((e) => ({ ...e, outText: '' })) }
  }
  return resplit({ ...bet, winnerIds: marked })
}

export function removeFromPot(bet: PotDraft, personId: string): PotDraft {
  return resplit({
    ...bet,
    entries: bet.entries.filter((e) => e.personId !== personId),
    winnerIds: bet.winnerIds.filter((id) => id !== personId),
  })
}

export function addToPot(bet: PotDraft, personId: string): PotDraft {
  if (bet.entries.some((e) => e.personId === personId)) return bet
  return resplit({ ...bet, entries: [...bet.entries, { personId, inText: bet.buyInText, outText: '' }] })
}

/** If winners are marked, recompute their Outs from the current pot. */
function resplit(bet: PotDraft): PotDraft {
  if (bet.winnerIds.length === 0) return bet
  const ins = bet.entries.map((e) => amountOrZero(e.inText))
  if (ins.some((c) => c === null)) return bet // can't split while an In is unreadable
  const total = (ins as Cents[]).reduce((a, b) => a + b, 0)
  // Leftover cent goes to the winner listed first in the table.
  const winnersInOrder = bet.entries.map((e) => e.personId).filter((id) => bet.winnerIds.includes(id))
  const shares = splitEvenly(total, winnersInOrder.length)
  const shareFor = new Map(winnersInOrder.map((id, i) => [id, shares[i]]))
  return {
    ...bet,
    entries: bet.entries.map((e) => ({ ...e, outText: centsToInput(shareFor.get(e.personId) ?? 0) })),
  }
}

// ── Reading amounts ───────────────────────────────────────────────────────

/** An empty field counts as $0. Returns null if the text isn't a valid amount. */
export function amountOrZero(text: string): Cents | null {
  return text.trim() === '' ? 0 : parseDollars(text)
}

/** Cents as an editable field value: 2000 → "20", 1250 → "12.50", 0 → "0". */
export function centsToInput(cents: Cents): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}

export function potDraftTotals(bet: PotDraft): { totalIn: Cents; totalOut: Cents } {
  const sum = (texts: string[]) => texts.reduce((acc, t) => acc + (amountOrZero(t) ?? 0), 0)
  return { totalIn: sum(bet.entries.map((e) => e.inText)), totalOut: sum(bet.entries.map((e) => e.outText)) }
}

/** Each player's running net across all bets, counting unreadable amounts as 0. */
export function draftNets(draft: SessionDraft): Map<string, Cents> {
  const nets = new Map<string, Cents>(draft.participantIds.map((id) => [id, 0]))
  const add = (id: string, c: Cents) => nets.set(id, (nets.get(id) ?? 0) + c)
  for (const bet of draft.bets) {
    if (bet.kind === 'pot') {
      for (const e of bet.entries) add(e.personId, (amountOrZero(e.outText) ?? 0) - (amountOrZero(e.inText) ?? 0))
    } else {
      const amount = amountOrZero(bet.amountText) ?? 0
      const loser = bet.playerIds.find((id) => id && id !== bet.winnerId)
      if (bet.winnerId && loser) {
        add(bet.winnerId, amount)
        add(loser, -amount)
      }
    }
  }
  return nets
}

// ── Checking and saving ───────────────────────────────────────────────────

/** Turns a bet draft into a Bet, or explains what's wrong with it. */
export function draftToBet(bet: BetDraft, nameOf: (id: string) => string): { bet?: Bet; problems: string[] } {
  const label = bet.label.trim() || undefined
  const problems: string[] = []

  if (bet.kind === 'pot') {
    const entries = bet.entries.map((e) => {
      const inC = amountOrZero(e.inText)
      const out = amountOrZero(e.outText)
      if (inC === null) problems.push(`${nameOf(e.personId)}’s In isn’t a valid amount.`)
      if (out === null) problems.push(`${nameOf(e.personId)}’s Out isn’t a valid amount.`)
      return { personId: e.personId, in: inC ?? 0, out: out ?? 0 }
    })
    if (problems.length) return { problems }
    const result: Bet = { kind: 'pot', id: bet.id, ...(label && { label }), entries }
    return problemsOr(result)
  }

  const amount = parseDollars(bet.amountText)
  if (amount === null && bet.amountText.trim()) problems.push('The amount isn’t valid.')
  const result: Bet = {
    kind: 'h2h',
    id: bet.id,
    ...(label && { label }),
    playerIds: bet.playerIds,
    winnerId: bet.winnerId,
    amount: amount ?? 0,
  }
  return problems.length ? { problems } : problemsOr(result)
}

function problemsOr(bet: Bet): { bet?: Bet; problems: string[] } {
  const problems = betProblems(bet)
  return problems.length ? { problems } : { bet, problems: [] }
}

/** Everything stopping the session from being saved. Empty means it can be saved. */
export function draftProblems(draft: SessionDraft, data: AppData): string[] {
  const problems: string[] = []
  if (!draft.date) problems.push('Pick a date.')
  if (!draft.activityId) problems.push('Pick an activity.')
  if (draft.participantIds.length < 2) problems.push('Pick at least 2 players.')
  if (draft.bets.length === 0) problems.push('Add a bet.')
  const nameOf = nameLookup(data)
  draft.bets.forEach((bet, i) => {
    const prefix = draft.bets.length > 1 ? `Bet ${i + 1}: ` : ''
    for (const p of draftToBet(bet, nameOf).problems) problems.push(prefix + p)
  })
  return problems
}

/** The saved Session. Call only when draftProblems is empty. */
export function draftToSession(draft: SessionDraft, data: AppData, now: Date, newId: () => string): Session {
  const nameOf = nameLookup(data)
  const stamp = now.toISOString()
  const notes = draft.notes.trim()
  return {
    id: draft.sessionId ?? newId(),
    date: draft.date,
    activityId: draft.activityId,
    participantIds: draft.participantIds,
    ...(notes && { notes }),
    bets: draft.bets.map((b) => draftToBet(b, nameOf).bet!),
    createdAt: draft.createdAt ?? stamp,
    updatedAt: stamp,
  }
}

/** For editing a saved session. */
export function sessionToDraft(session: Session): SessionDraft {
  return {
    sessionId: session.id,
    createdAt: session.createdAt,
    date: session.date,
    activityId: session.activityId,
    participantIds: session.participantIds,
    notes: session.notes ?? '',
    bets: session.bets.map((bet): BetDraft => {
      if (bet.kind === 'h2h') {
        return {
          kind: 'h2h',
          id: bet.id,
          label: bet.label ?? '',
          playerIds: bet.playerIds,
          winnerId: bet.winnerId,
          amountText: centsToInput(bet.amount),
        }
      }
      const ins = new Set(bet.entries.map((e) => e.in))
      return {
        kind: 'pot',
        id: bet.id,
        label: bet.label ?? '',
        buyInText: ins.size === 1 ? centsToInput(bet.entries[0].in) : '',
        entries: bet.entries.map((e) => ({ personId: e.personId, inText: centsToInput(e.in), outText: centsToInput(e.out) })),
        winnerIds: [],
      }
    }),
  }
}

export function saveSession(data: AppData, session: Session): AppData {
  const exists = data.sessions.some((s) => s.id === session.id)
  return {
    ...data,
    sessions: exists ? data.sessions.map((s) => (s.id === session.id ? session : s)) : [...data.sessions, session],
  }
}

function nameLookup(data: AppData): (id: string) => string {
  const names = new Map(data.people.map((p) => [p.id, p.name]))
  return (id) => names.get(id) ?? 'Someone'
}

// ── Picking players ───────────────────────────────────────────────────────

/** Roster for the player picker: people tagged with the activity first, then everyone else, A–Z. */
export function pickerOrder(people: Person[], activityId: string): Person[] {
  const byName = (a: Person, b: Person) => a.name.localeCompare(b.name)
  const active = people.filter((p) => !p.removedAt)
  const tagged = active.filter((p) => activityId && p.tags.includes(activityId)).sort(byName)
  const rest = active.filter((p) => !tagged.includes(p)).sort(byName)
  return [...tagged, ...rest]
}

/** Activities to offer: active ones, plus the session's own if it was since removed. */
export function activityOptions(data: AppData, currentId: string) {
  const active = activeActivities(data)
  const current = data.activities.find((a) => a.id === currentId)
  return current && current.removedAt ? [...active, current] : active
}
