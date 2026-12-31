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

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
  if (path === 'sessions') return { name: 'sessions' }
  if (path === 'settings') return { name: 'settings' }
  if (path === 'new') return { name: 'newSession' }
  return { name: 'leaderboard' }
}

export function routeHref(route: Route): string {
  switch (route.name) {
    case 'leaderboard':
      return '#/'
    case 'newSession':
      return '#/new'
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
