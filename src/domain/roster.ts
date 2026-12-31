import type { Activity, AppData, Person } from './types'

/**
 * Edits to the roster, activities and bet labels. Each function takes the
 * current AppData and returns a new one; nothing is changed in place.
 * Check the matching *Problem function first; these assume valid input.
 */

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export const activePeople = (data: AppData): Person[] => data.people.filter((p) => !p.removedAt)
export const activeActivities = (data: AppData): Activity[] => data.activities.filter((a) => !a.removedAt)

// ── People ────────────────────────────────────────────────────────────────

/** Why this name can't be used, or null if it's fine. Pass exceptId when renaming. */
export function personNameProblem(data: AppData, name: string, exceptId?: string): string | null {
  if (!name.trim()) return 'Enter a name.'
  if (activePeople(data).some((p) => p.id !== exceptId && sameName(p.name, name))) {
    return 'Someone on the roster already has that name.'
  }
  return null
}

export function addPerson(data: AppData, person: Pick<Person, 'id' | 'name' | 'tags'>): AppData {
  return { ...data, people: [...data.people, { ...person, name: person.name.trim() }] }
}

export function updatePerson(data: AppData, id: string, changes: Pick<Person, 'name' | 'tags'>): AppData {
  return {
    ...data,
    people: data.people.map((p) => (p.id === id ? { ...p, ...changes, name: changes.name.trim() } : p)),
  }
}

/** True if any saved session includes this person. */
export function isPersonInSessions(data: AppData, id: string): boolean {
  return data.sessions.some(
    (s) =>
      s.participantIds.includes(id) ||
      s.bets.some((b) => (b.kind === 'pot' ? b.entries.some((e) => e.personId === id) : b.playerIds.includes(id))),
  )
}

/**
 * Takes someone off the roster. If they're in past sessions they're kept,
 * marked removed, so history and the all-time leaderboard still show them.
 * Otherwise they're deleted completely.
 */
export function removePerson(data: AppData, id: string, now: Date = new Date()): AppData {
  if (!isPersonInSessions(data, id)) {
    return { ...data, people: data.people.filter((p) => p.id !== id) }
  }
  return {
    ...data,
    people: data.people.map((p) => (p.id === id ? { ...p, removedAt: now.toISOString() } : p)),
  }
}

// ── Activities ────────────────────────────────────────────────────────────

export function activityNameProblem(data: AppData, name: string, exceptId?: string): string | null {
  if (!name.trim()) return 'Enter a name.'
  if (activeActivities(data).some((a) => a.id !== exceptId && sameName(a.name, name))) {
    return 'That activity already exists.'
  }
  return null
}

export function addActivity(data: AppData, activity: Pick<Activity, 'id' | 'name'>): AppData {
  return { ...data, activities: [...data.activities, { ...activity, name: activity.name.trim() }] }
}

export function renameActivity(data: AppData, id: string, name: string): AppData {
  return {
    ...data,
    activities: data.activities.map((a) => (a.id === id ? { ...a, name: name.trim() } : a)),
  }
}

export function isActivityInSessions(data: AppData, id: string): boolean {
  return data.sessions.some((s) => s.activityId === id)
}

/**
 * Removes an activity. Kept (marked removed) if past sessions use it, deleted otherwise.
 * Either way it's taken off everyone's tags.
 */
export function removeActivity(data: AppData, id: string, now: Date = new Date()): AppData {
  const activities = isActivityInSessions(data, id)
    ? data.activities.map((a) => (a.id === id ? { ...a, removedAt: now.toISOString() } : a))
    : data.activities.filter((a) => a.id !== id)
  const people = data.people.map((p) => (p.tags.includes(id) ? { ...p, tags: p.tags.filter((t) => t !== id) } : p))
  return { ...data, activities, people }
}

/**
 * Moves an activity one place up (-1) or down (+1) among the visible ones,
 * skipping over removed activities, which aren't shown.
 */
export function moveActivity(data: AppData, id: string, direction: -1 | 1): AppData {
  const list = [...data.activities]
  const from = list.findIndex((a) => a.id === id)
  if (from === -1) return data
  let to = from + direction
  while (to >= 0 && to < list.length && list[to].removedAt) to += direction
  if (to < 0 || to >= list.length) return data
  ;[list[from], list[to]] = [list[to], list[from]]
  return { ...data, activities: list }
}

// ── Bet labels ────────────────────────────────────────────────────────────
// Bets store the label text itself, so editing this list never changes past bets.

export function betLabelProblem(data: AppData, label: string, exceptIndex?: number): string | null {
  if (!label.trim()) return 'Enter a label.'
  if (data.betLabels.some((l, i) => i !== exceptIndex && sameName(l, label))) return 'That label already exists.'
  return null
}

export function addBetLabel(data: AppData, label: string): AppData {
  return { ...data, betLabels: [...data.betLabels, label.trim()] }
}

export function renameBetLabel(data: AppData, index: number, label: string): AppData {
  return { ...data, betLabels: data.betLabels.map((l, i) => (i === index ? label.trim() : l)) }
}

export function removeBetLabel(data: AppData, index: number): AppData {
  return { ...data, betLabels: data.betLabels.filter((_, i) => i !== index) }
}
