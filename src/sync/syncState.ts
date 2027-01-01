/**
 * What this device knows about its Drive copy. Bookkeeping only, never trip data, so it is in localStorage.
 * The prefix keeps it apart from other apps on the same GitHub Pages site.
 */
const PREFIX = 'travel-hub.drive.'
type Key = 'connected' | 'lastSyncedAt' | 'pendingSync' | 'indexFileId'

/** Used instead when storage is blocked. */
const memory = new Map<Key, string>()

function read(key: Key): string | null {
  try {
    return localStorage.getItem(PREFIX + key)
  } catch {
    return memory.get(key) ?? null
  }
}

function write(key: Key, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, value)
  } catch {
    if (value === null) memory.delete(key)
    else memory.set(key, value)
  }
}

export const isConnected = () => read('connected') !== null
export const setConnected = () => write('connected', '1')

export const lastSyncedAt = () => Number(read('lastSyncedAt') ?? 0)
export const indexFileId = () => read('indexFileId')

/** When the latest edit that is not in Drive yet was made, or `null` if there is none. */
export function pendingSync(): number | null {
  const value = read('pendingSync')
  return value === null ? null : Number(value)
}

/**
 * Records an edit. Its time is always later than the last sync and the edit before, even if this device's
 * clock runs behind another's.
 */
export function markPending() {
  write('pendingSync', String(Math.max(Date.now(), lastSyncedAt() + 1, (pendingSync() ?? 0) + 1)))
}

/** Records a finished sync. Edits made after `included`, the one it covered, still wait for the next. */
export function markSynced(at: number, included: number | null, fileId?: string) {
  const pending = pendingSync()
  write('lastSyncedAt', String(at))
  if (fileId) write('indexFileId', fileId)
  write('pendingSync', pending === null || pending === included ? null : String(Math.max(pending, at + 1)))
}

/** Forgets the Drive copy, so that connecting again compares everything afresh. */
export function forgetDrive() {
  for (const key of ['connected', 'lastSyncedAt', 'pendingSync', 'indexFileId'] as const) write(key, null)
}
