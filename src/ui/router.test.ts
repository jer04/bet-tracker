import { describe, expect, it } from 'vitest'
import { parseRoute, routeHref, type Route } from './router'

describe('routes', () => {
  it('round-trips every route through its URL', () => {
    const routes: Route[] = [
      { name: 'leaderboard' },
      { name: 'sessions' },
      { name: 'settings' },
      { name: 'newSession' },
      { name: 'editSession', id: '6f1c-a2' },
      { name: 'person', id: 'p/1 x' },
    ]
    for (const r of routes) expect(parseRoute(routeHref(r))).toEqual(r)
  })

  it('falls back to the leaderboard for anything unknown', () => {
    expect(parseRoute('')).toEqual({ name: 'leaderboard' })
    expect(parseRoute('#/nope')).toEqual({ name: 'leaderboard' })
  })
})
