import { useEffect, useRef, useState } from 'react'
import type { Backup } from '../trips/backup'
import { formatTimestamp } from '../trips/dates'
import type { Trip } from '../trips/model'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from './buttons'

interface Props {
  backup: Backup
  existing: Trip
  onChoose: (mode: 'NEW' | 'REPLACE') => void
  onCancel: () => void
}

/** Asks what to do with a backup of a trip that is already on this device. */
export function ImportDialog({ backup, existing, onChoose, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => dialog.current?.showModal(), [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="import-title"
      onClose={onCancel}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-5 text-ink shadow-lg backdrop:bg-overlay/60"
    >
      <h2 id="import-title" className="text-[18px] font-semibold wrap-anywhere">
        {confirming ? `Replace “${existing.title}”?` : `“${existing.title}” is already on this device`}
      </h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 tabular-nums">
        <dt className="text-muted">On this device</dt>
        <dd>changed {formatTimestamp(existing.updatedAt)}</dd>
        <dt className="text-muted">In the backup</dt>
        <dd>changed {formatTimestamp(backup.contents.trip.updatedAt)}</dd>
      </dl>
      <p className="mt-3 text-ink-2">
        {confirming
          ? 'Everything in the copy on this device is overwritten. This can’t be undone.'
          : 'Keep both as separate trips, or replace the copy on this device.'}
        {backup.kind === 'TEXT' &&
          (confirming
            ? ' The backup has no screenshots, so the ones here are kept.'
            : ' This backup has no screenshots.')}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {confirming ? (
          <button type="button" className={PRIMARY_BUTTON} onClick={() => onChoose('REPLACE')}>
            Replace trip
          </button>
        ) : (
          <>
            <button type="button" className={PRIMARY_BUTTON} onClick={() => onChoose('NEW')}>
              Import as New
            </button>
            <button type="button" className={SECONDARY_BUTTON} onClick={() => setConfirming(true)}>
              Replace Existing
            </button>
          </>
        )}
        <button type="button" className={SECONDARY_BUTTON} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </dialog>
  )
}
