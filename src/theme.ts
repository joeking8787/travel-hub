import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'

// index.html reads the same key before the first paint. It is a setting of this device, not trip data.
const KEY = 'theme'
const BAR_COLORS = { dark: '#111827', light: '#ffffff' }
const listeners = new Set<() => void>()

const current = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', BAR_COLORS[theme])
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Storage is blocked, so the choice lasts until the app is closed.
  }
  listeners.forEach((listener) => listener())
}

export function useTheme(): Theme {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, current)
}
