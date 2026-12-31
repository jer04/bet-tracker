import { betProblems } from './bets'
import type { AppData } from './types'

/**
 * A thorough check of data from outside the app (an imported file), so a
 * damaged or unrelated file is rejected before it replaces anything.
 * Returns the problems found; empty means it's safe to use.
 */
export function appDataProblems(value: unknown): string[] {
  if (!isObject(value)) return ['This isn’t a Bet Tracker file.']
  if (value.version !== 1) {
    return typeof value.version === 'number'
      ? [`This file is from a different version of the app (version ${value.version}).`]
      : ['This isn’t a Bet Tracker file.']
  }
  for (const key of ['activities', 'people', 'betLabels', 'sessions'] as const) {
    if (!Array.isArray(value[key])) return ['This isn’t a Bet Tracker file.']
  }

  const problems: string[] = []
  const data = value as unknown as AppData
  const activityIds = new Set<string>()
  const personIds = new Set<string>()

  data.activities.forEach((a, i) => {
    if (!isObject(a) || !isText(a.id) || !isText(a.name)) problems.push(`Activity ${i + 1} is missing its id or name.`)
    else activityIds.add(a.id)
  })
  data.people.forEach((p, i) => {
    if (!isObject(p) || !isText(p.id) || !isText(p.name) || !Array.isArray(p.tags)) problems.push(`Person ${i + 1} is incomplete.`)
    else personIds.add(p.id)
  })
  if (!data.betLabels.every((l) => typeof l === 'string')) problems.push('A bet label isn’t text.')

  data.sessions.forEach((s, i) => {
    const where = `Session ${i + 1}`
    if (!isObject(s) || !isText(s.id) || !/^\d{4}-\d{2}-\d{2}$/.test(String(s.date)) || !Array.isArray(s.participantIds) || !Array.isArray(s.bets)) {
      problems.push(`${where} is incomplete.`)
      return
    }
    if (!activityIds.has(s.activityId)) problems.push(`${where} uses an activity that isn’t in the file.`)
    if (s.participantIds.some((id) => !personIds.has(id))) problems.push(`${where} includes someone who isn’t in the file.`)
    s.bets.forEach((b, j) => {
      const bet = `${where}, bet ${j + 1}`
      if (!isObject(b) || (b.kind !== 'pot' && b.kind !== 'h2h')) return problems.push(`${bet} is incomplete.`)
      if (b.kind === 'pot' && (!Array.isArray(b.entries) || b.entries.some((e) => !isObject(e) || !personIds.has(e.personId)))) {
        return problems.push(`${bet} is incomplete.`)
      }
      if (b.kind === 'h2h' && (!Array.isArray(b.playerIds) || b.playerIds.length !== 2 || b.playerIds.some((id) => !personIds.has(id)))) {
        return problems.push(`${bet} is incomplete.`)
      }
      for (const p of betProblems(b)) problems.push(`${bet}: ${p}`)
    })
  })

  // A broken file can have hundreds of problems; the first few are enough to explain.
  return problems.length > 5 ? [...problems.slice(0, 5), `…and ${problems.length - 5} more.`] : problems
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isText(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0
}
