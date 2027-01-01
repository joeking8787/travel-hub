import { useState } from 'react'
import { showToast } from '../components/Toast'
import { db } from '../db'
import { navigate, type Route } from '../routing'
import { BackupError, importBackup, readBackup, type Backup } from '../trips/backup'
import type { Trip } from '../trips/model'
import { openTrip } from '../trips/tripStore'

/** Opens and imports trips, one thing at a time, and says what went wrong. */
export function useTripImport() {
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

  async function open(id: string, page: Route = 'trip') {
    await openTrip(id)
    navigate(page)
  }

  async function finishImport(backup: Backup, mode: 'NEW' | 'REPLACE') {
    const id = await importBackup(backup, mode)
    showToast(mode === 'NEW' ? 'Trip imported' : 'Trip replaced')
    await open(id)
  }

  const importFile = (file: File) =>
    void run(async () => {
      const backup = await readBackup(file)
      const existing = await db.trips.get(backup.contents.trip.id)
      if (existing) setConflict({ backup, existing })
      else await finishImport(backup, 'NEW')
    })

  return {
    busy,
    error,
    conflict,
    importFile,
    /** Opens a trip, or the one that `add` adds first. */
    open: (trip: string | (() => Promise<string>), page?: Route) =>
      void run(async () => open(typeof trip === 'string' ? trip : await trip(), page)),
    /** Answers what to do with a trip that is already here. `null` leaves everything as it is. */
    resolve(mode: 'NEW' | 'REPLACE' | null) {
      setConflict(null)
      if (conflict && mode) void run(() => finishImport(conflict.backup, mode))
    },
  }
}
