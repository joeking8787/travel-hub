import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { BlobThumbnail } from '../components/BlobThumbnail'
import { SECONDARY_BUTTON } from '../components/buttons'
import { ErrorMessage } from '../components/ErrorMessage'
import { db } from '../db'
import { useHash } from '../routing'
import { openAssign } from '../attachments/overlays'
import { getOpenTrip } from '../trips/tripStore'

const ERRORS: Record<string, string> = {
  save: 'Those files couldn’t be saved. Free up some space on this device, then share them again.',
  unsupported: 'Nothing was saved. Only images and PDFs can be shared here.',
}

export function SharedPage() {
  const files = useLiveQuery(() => db.sharedInbox.orderBy('id').reverse().toArray())
  const trip = useLiveQuery(getOpenTrip)
  const params = new URLSearchParams(useHash().split('?')[1])
  const error = ERRORS[params.get('error') ?? '']
  const justShared = params.has('new')

  // Files arriving from the share sheet go straight to the save window, once.
  useEffect(() => {
    if (!justShared || !files || trip === undefined) return
    const latest = files.filter((file) => file.receivedAt === files[0]?.receivedAt).reverse()
    if (trip && latest.length > 0) openAssign({ kind: 'SHARED', tripId: trip.id, files: latest })
    window.location.replace('#/shared')
  }, [justShared, files, trip])

  return (
    <div className="mx-auto max-w-xl py-6 md:py-14">
      <h1 className="text-[22px] font-bold">Shared files</h1>
      <ErrorMessage>{error ?? null}</ErrorMessage>
      {files?.length === 0 && (
        <p className="mt-2 text-ink-2">
          Share a screenshot or PDF from another app to Travel Planner and it appears here.
        </p>
      )}
      {files && files.length > 0 && (
        <>
          <p className="mt-2 text-ink-2">
            {trip
              ? `Saved on this device. Add them to “${trip.title}” when you’re ready.`
              : 'Saved on this device. Open a trip to add them to it.'}
          </p>
          {trip === null && (
            <a href="#/" className={`mt-3 ${SECONDARY_BUTTON}`}>
              Choose a trip
            </a>
          )}
          {trip && files.length > 1 && (
            <button
              type="button"
              onClick={() => openAssign({ kind: 'SHARED', tripId: trip.id, files: [...files].reverse() })}
              className={`mt-3 ${SECONDARY_BUTTON}`}
            >
              Add all {files.length}
            </button>
          )}
          <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface shadow-card">
            {files.map((file) => (
              <li key={file.id} className="flex items-center gap-3 p-3">
                <BlobThumbnail blob={file.blob} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{file.fileName}</span>
                  <time
                    dateTime={new Date(file.receivedAt).toISOString()}
                    className="block text-[13px] text-muted tabular-nums"
                  >
                    {new Date(file.receivedAt).toLocaleString()}
                  </time>
                </span>
                {trip && (
                  <button
                    type="button"
                    aria-label={`Add ${file.fileName}`}
                    onClick={() => openAssign({ kind: 'SHARED', tripId: trip.id, files: [file] })}
                    className={`shrink-0 ${SECONDARY_BUTTON}`}
                  >
                    Add
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
