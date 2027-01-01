import { useSyncExternalStore } from 'react'

const PAGES = ['new', 'trip', 'research', 'planner', 'doc', 'calendar', 'shared'] as const
export type Route = 'home' | (typeof PAGES)[number]

export function parseHash(hash: string): Route {
  const name = hash.replace(/^#\/?/, '').split('?')[0]
  return PAGES.find((page) => page === name) ?? 'home'
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash)
}

export function useRoute(): Route {
  return parseHash(useHash())
}

export function navigate(route: Route) {
  window.location.hash = route === 'home' ? '#/' : `#/${route}`
}
