import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

export type OfflineStatus = 'preparing' | 'ready' | 'unavailable'

let status: OfflineStatus = 'preparing'
const listeners = new Set<() => void>()

function setStatus(next: OfflineStatus) {
  status = next
  listeners.forEach((listener) => listener())
}

export function startPwa() {
  // Ask the browser not to evict IndexedDB when the device runs low on space.
  void navigator.storage?.persist?.().catch(() => false)

  if (!('serviceWorker' in navigator) || import.meta.env.DEV) {
    setStatus('unavailable')
    return
  }
  // A worker only becomes active after every app file has been precached.
  void navigator.serviceWorker.ready.then(() => setStatus('ready'))
  registerSW({
    immediate: true,
    onRegisterError(error) {
      console.error('Service worker registration failed', error)
      // A failed update check must not hide an already working offline copy.
      if (status !== 'ready') setStatus('unavailable')
    },
  })
}

export function useOfflineStatus(): OfflineStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => status,
  )
}
