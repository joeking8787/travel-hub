import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, FolderInput, Plus, Sparkles } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { ErrorMessage } from '../components/ErrorMessage'
import { ThemeToggle } from '../components/ThemeToggle'
import { ImportDialog } from '../components/ImportDialog'
import { showToast } from '../components/Toast'
import { db } from '../db'
import { navigate } from '../routing'
import { BackupError, importBackup, readBackup, type Backup } from '../trips/backup'
import { formatTimestamp } from '../trips/dates'
import { addDemoTrip } from '../trips/demoTrip'
import type { Trip } from '../trips/model'
import { driveConfigured } from '../sync/driveSync'
import { openTrip } from '../trips/tripStore'

export function WelcomePage() {
  const trips = useLiveQuery(async () => (await db.trips.toArray()).sort((a, b) => b.updatedAt - a.updatedAt))
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [conflict, setConflict] = useState<{ backup: Backup; existing: Trip } | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      if (!(cause instanceof BackupError)) console.error('Could not save the trip', cause)
      setError(
        cause instanceof BackupError
          ? cause.message
          : 'The trip couldn’t be saved, so nothing was changed. This device may be out of space.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function open(id: string) {
    await openTrip(id)
    navigate('trip')
  }

  async function finishImport(backup: Backup, mode: 'NEW' | 'REPLACE') {
    const id = await importBackup(backup, mode)
    showToast(mode === 'NEW' ? 'Trip imported' : 'Trip replaced')
    await open(id)
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // so choosing the same file again still counts as a change
    if (!file) return
    void run(async () => {
      const backup = await readBackup(file)
      const existing = await db.trips.get(backup.contents.trip.id)
      if (existing) setConflict({ backup, existing })
      else await finishImport(backup, 'NEW')
    })
  }

  const actions = [
    { label: 'Create New Trip', hint: 'Start with an empty itinerary.', icon: Plus, onClick: () => navigate('new') },
    {
      label: 'Import Trip Bundle',
      hint: 'Open a backup, or a trip saved as JSON (.json or .txt).',
      icon: FolderInput,
      onClick: () => fileInput.current?.click(),
    },
    {
      label: 'Demo Trip (5-Day Sample)',
      hint: 'Look around with a made-up trip.',
      icon: Sparkles,
      onClick: () => void run(async () => open(await addDemoTrip())),
    },
  ]

  if (!trips) return null
  return (
    <div className="mx-auto max-w-xl py-6 md:py-14">
      <div className="flex items-start justify-between gap-2">
        <h1 className="text-[22px] font-bold">{trips.length > 0 ? 'Your trips' : 'Plan a trip, online or off'}</h1>
        <span className="md:hidden">
          <ThemeToggle />
        </span>
      </div>
      <p className="mt-2 text-ink-2">
        Your trips and screenshots stay in this browser, on this device.{' '}
        {driveConfigured
          ? 'Nothing is uploaded unless you connect your Google Drive.'
          : 'Nothing is uploaded.'}
      </p>
      <ErrorMessage>{error}</ErrorMessage>

      {trips.length > 0 && (
        <ul
          aria-label="Your trips"
          className="mt-6 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card"
        >
          {trips.map((trip) => (
            <li key={trip.id}>
              <button
                type="button"
                onClick={() => void run(() => open(trip.id))}
                className="flex min-h-16 w-full cursor-pointer items-center gap-4 px-4 py-3 text-left hover:bg-hover"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{trip.title}</span>
                  <span className="block text-[13px] text-muted tabular-nums">
                    {trip.dateRangeLabel || 'No dates yet'} • changed {formatTimestamp(trip.updatedAt)}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ul
        aria-label="Add a trip"
        className="mt-6 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card"
      >
        {actions.map(({ label, hint, icon: Icon, onClick }) => (
          <li key={label}>
            <button
              type="button"
              disabled={busy}
              onClick={onClick}
              className="flex min-h-16 w-full cursor-pointer items-center gap-4 px-4 py-3 text-left hover:bg-hover disabled:cursor-default disabled:opacity-60"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-brand" />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-[13px] text-muted">{hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <input
        ref={fileInput}
        type="file"
        hidden
        aria-label="Trip backup file"
        accept=".zip,.json,.txt,application/zip,application/x-zip-compressed,application/json,text/plain"
        onChange={chooseFile}
      />

      {conflict && (
        <ImportDialog
          {...conflict}
          onCancel={() => setConflict(null)}
          onChoose={(mode) => {
            setConflict(null)
            void run(() => finishImport(conflict.backup, mode))
          }}
        />
      )}
    </div>
  )
}
