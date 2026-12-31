import { useSyncExternalStore } from 'react'

/**
 * Tiny hash router: #/sessions, #/settings, and so on. Hash URLs work on
 * GitHub Pages without server setup, and the phone's back gesture works.
 */

export type Route =
  | { name: 'leaderboard' }
  | { name: 'sessions' }
  | { name: 'settings' }
  | { name: 'newSession' }
  | { name: 'editSession'; id: string }
  | { name: 'person'; id: string }

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
  if (path === 'sessions') return { name: 'sessions' }
  if (path === 'settings') return { name: 'settings' }
  if (path === 'new') return { name: 'newSession' }
  const edit = /^session\/(.+)$/.exec(path)
  if (edit) return { name: 'editSession', id: decodeURIComponent(edit[1]) }
  const person = /^person\/(.+)$/.exec(path)
  if (person) return { name: 'person', id: decodeURIComponent(person[1]) }
  return { name: 'leaderboard' }
}

export function routeHref(route: Route): string {
  switch (route.name) {
    case 'leaderboard':
      return '#/'
    case 'newSession':
      return '#/new'
    case 'editSession':
      return `#/session/${encodeURIComponent(route.id)}`
    case 'person':
      return `#/person/${encodeURIComponent(route.id)}`
    default:
      return `#/${route.name}`
  }
}

export function navigate(route: Route): void {
  window.location.hash = routeHref(route)
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return parseRoute(hash)
}
