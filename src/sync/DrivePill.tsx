import { Cloud, CloudAlert, CloudCheck, CloudOff, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { Sheet } from '../components/Sheet'
import type { SyncStatus } from '../services/googleDriveSync'
import { formatTimestamp } from '../trips/dates'
import { connectDrive, disconnectDrive, driveConfigured, syncNow, useDriveSync } from './driveSync'
import { isConnected } from './syncState'

const QUIET = 'border-line bg-surface text-muted'
const GOOD = 'border-booked-line bg-booked-soft text-booked'
const ASK = 'border-venue-line bg-venue-soft text-venue'
const BAD = 'border-alert-line bg-alert-soft text-alert'

const LOOKS: Record<SyncStatus, { label: string; icon: typeof Cloud; style: string; about: string }> = {
  offline: { label: 'Offline', icon: CloudOff, style: QUIET, about: 'You’re offline. Trips work as usual and sync later.' },
  disconnected: {
    label: 'Connect Drive', icon: Cloud, style: 'border-brand-line bg-brand-soft text-brand',
    about: 'Keep your trips and screenshots the same on all your devices, through a private folder in your own Google Drive.',
  },
  connected: { label: 'Synced ✓', icon: CloudCheck, style: GOOD, about: 'Your trips are in your Google Drive.' },
  syncing: { label: 'Syncing...', icon: RefreshCw, style: QUIET, about: 'Sending your latest changes.' },
  synced: { label: 'Synced ✓', icon: CloudCheck, style: GOOD, about: 'Your trips are in your Google Drive.' },
  token_expired: {
    label: 'Reconnect Drive', icon: CloudAlert, style: ASK,
    about: 'Google asks you to reconnect after an hour, or when the app is reopened. Changes wait on this device until then.',
  },
  conflict: { label: 'Choose version', icon: CloudAlert, style: ASK, about: 'Trips changed both here and in Drive.' },
  error: { label: 'Sync failed', icon: CloudAlert, style: BAD, about: 'The last sync didn’t work.' },
}

/** Shows how Drive sync is doing, and opens its menu. Only an icon where the bar has no room for words. */
export function DrivePill() {
  const { status, checkedAt, problem } = useDriveSync()
  const [menu, setMenu] = useState<DOMRect | null>(null)
  if (!driveConfigured) return null

  const { label, icon: Icon, style, about } = LOOKS[status]
  const signIn = status === 'disconnected' || status === 'token_expired'
  const act = (action: () => unknown) => () => {
    setMenu(null)
    void action()
  }
  return (
    <>
      <button
        type="button"
        aria-label={`Google Drive: ${label}`}
        title={`Google Drive: ${label}`}
        onClick={(event) => {
          // With its words on show, the pill does what it says.
          if (signIn && matchMedia('(min-width: 80rem)').matches) void connectDrive()
          else setMenu(event.currentTarget.getBoundingClientRect())
        }}
        className="flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-md hover:bg-hover"
      >
        <span className={`flex items-center gap-1.5 rounded-full border p-1.5 text-xs font-semibold whitespace-nowrap xl:px-2.5 xl:py-1 ${style}`}>
          <Icon aria-hidden className={`size-4 xl:size-3.5 ${status === 'syncing' ? 'animate-spin motion-reduce:animate-none' : ''}`} />
          <span className="hidden xl:inline">{label}</span>
        </span>
      </button>
      {menu && (
        <Sheet title="Google Drive sync" anchor={menu} onClose={() => setMenu(null)}>
          <p className="mt-2 font-semibold">{label}</p>
          <p className="mt-1 text-ink-2">
            {about} {problem}
          </p>
          {checkedAt && <p className="mt-2 text-[13px] text-muted tabular-nums">Last synced {formatTimestamp(checkedAt)}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {signIn && (
              <button type="button" className={PRIMARY_BUTTON} onClick={act(connectDrive)}>
                {label}
              </button>
            )}
            {(status === 'synced' || status === 'error' || status === 'conflict') && (
              <button type="button" className={PRIMARY_BUTTON} onClick={act(syncNow)}>
                {status === 'conflict' ? 'Choose version' : 'Sync now'}
              </button>
            )}
            {isConnected() && status !== 'syncing' && (
              <button type="button" className={SECONDARY_BUTTON} onClick={act(disconnectDrive)}>
                Disconnect
              </button>
            )}
          </div>
        </Sheet>
      )}
    </>
  )
}
