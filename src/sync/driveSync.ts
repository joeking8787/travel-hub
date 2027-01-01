import { useSyncExternalStore } from 'react'
import { showToast } from '../components/Toast'
import {
  hasValidToken, signInToDrive, signOutDrive, syncWithGoogleDrive, type ConflictChoice, type SyncStatus,
} from '../services/googleDriveSync'
import { createAdapters, EditedMeanwhile, saveReplaced, type Version } from './adapters'
import { watchEdits } from './edits'
import { forgetDrive, isConnected, markPending, pendingSync, setConnected } from './syncState'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const PUSH_DELAY_MS = 4000
/** Coming back to the app checks Drive at most this often, unless there is something to send. */
const CHECK_EVERY_MS = 15_000

export const driveConfigured = CLIENT_ID !== ''

interface DriveState {
  status: SyncStatus
  /** When this device last agreed with Drive, since the app was opened. */
  checkedAt: number | null
  /** Why the last sync failed. */
  problem: string | null
  conflict: (ConflictChoice & { choose: (version: Version | 'cancel') => void }) | null
}

let state: DriveState = { status: 'disconnected', checkedAt: null, problem: null, conflict: null }
const listeners = new Set<() => void>()
function update(change: Partial<DriveState>) {
  state = { ...state, ...change }
  listeners.forEach((listener) => listener())
}

export function useDriveSync(): DriveState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}

const adapters = createAdapters(async (info) => {
  const version = await new Promise<Version | 'cancel'>((choose) => update({ conflict: { ...info, choose } }))
  update({ conflict: null })
  // If this fails the sync stops, so nothing is overwritten without a copy.
  if (version !== 'cancel') await saveReplaced(version, info.remotePayload)
  return version
})

let running = false
let signingIn = false
let timer: ReturnType<typeof setTimeout> | undefined

function schedule() {
  clearTimeout(timer)
  timer = setTimeout(() => void autoSync(), PUSH_DELAY_MS)
}

function explain(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  if (message === 'SCHEMA_NEWER') return 'Drive’s copy was made by a newer version of Travel Planner. Update the app here first.'
  if (message.includes('storageQuotaExceeded')) return 'Your Google Drive is full.'
  return 'Your changes are safe on this device. It will try again.'
}

/** Syncs now. Needs a valid token. */
export async function syncNow() {
  if (running) return
  running = true
  clearTimeout(timer)
  update({ status: 'syncing', problem: null })
  try {
    const run = () => syncWithGoogleDrive(CLIENT_ID, adapters)
    // One window at a time, so two cannot both create the file or overwrite each other.
    const { status } = await (navigator.locks ? navigator.locks.request('travel-hub.drive', run) : run())
    update(status === 'synced' ? { status, checkedAt: Date.now() } : { status })
  } catch (error) {
    if (error instanceof EditedMeanwhile) update({ status: 'syncing' })
    else if (!navigator.onLine) update({ status: 'offline' })
    else if (!hasValidToken()) update({ status: 'token_expired' })
    else {
      console.error('Drive sync failed', error)
      update({ status: 'error', problem: explain(error) })
    }
  } finally {
    running = false
  }
  if (pendingSync() !== null && (state.status === 'synced' || state.status === 'syncing')) {
    update({ status: 'syncing' })
    schedule()
  }
}

/** Syncs if that needs nothing from the user: Google's window may only open from a tap. */
async function autoSync() {
  if (running || signingIn) return
  if (!navigator.onLine) update({ status: 'offline' })
  else if (!isConnected()) update({ status: 'disconnected' })
  else if (!hasValidToken()) update({ status: 'token_expired' })
  // A choice that was put off waits until the user asks for it.
  else if (state.status !== 'conflict') await syncNow()
}

/** Signs in, then syncs. Call it from a tap. */
export async function connectDrive() {
  if (running || signingIn) return
  const before = state.status
  signingIn = true
  update({ status: 'syncing' })
  try {
    await signInToDrive(CLIENT_ID, isConnected())
  } catch (error) {
    const reason = error instanceof Error ? error.message : ''
    update({ status: navigator.onLine ? before : 'offline' })
    if (reason !== 'popup_closed' && reason !== 'access_denied') {
      console.error('Google sign-in failed', error)
      showToast(reason === 'popup_failed_to_open' ? 'Google’s window was blocked. Try again.' : 'Couldn’t sign in to Google. Try again.')
    }
    return
  } finally {
    signingIn = false
  }
  setConnected()
  await syncNow()
}

/** Stops syncing. Trips stay here and in Drive. */
export function disconnectDrive() {
  if (running) return
  clearTimeout(timer)
  signOutDrive()
  forgetDrive()
  update({ status: navigator.onLine ? 'disconnected' : 'offline', checkedAt: null, problem: null })
}

/** Starts watching for edits and for the app coming back. Makes no request until Drive is connected. */
export function startDriveSync() {
  if (!driveConfigured) return
  watchEdits(() => {
    // Before the first sync there is nothing to keep track of: it compares everything.
    if (!isConnected()) return
    markPending()
    if (running || !navigator.onLine || state.status === 'conflict') return
    update({ status: hasValidToken() ? 'syncing' : 'token_expired' })
    schedule()
  })
  const comeBack = () => {
    if (document.visibilityState !== 'visible') return
    const recent = state.checkedAt !== null && Date.now() - state.checkedAt < CHECK_EVERY_MS
    // Edits that are waiting for their delay are sent when it ends.
    if (state.status === 'syncing' || (recent && state.status === 'synced' && pendingSync() === null)) return
    void autoSync()
  }
  window.addEventListener('focus', comeBack)
  document.addEventListener('visibilitychange', comeBack)
  window.addEventListener('online', () => void autoSync())
  window.addEventListener('offline', () => !running && update({ status: 'offline' }))
  void autoSync()
}
