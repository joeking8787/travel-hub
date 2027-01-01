import { useLiveQuery } from 'dexie-react-hooks'
import { useId, useState, type FormEvent } from 'react'
import { BlobThumbnail } from '../components/BlobThumbnail'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { ErrorMessage } from '../components/ErrorMessage'
import { useModal } from '../components/useModal'
import { formatDay, localToday } from '../trips/dates'
import type { TripContents } from '../trips/model'
import { readTrip } from '../trips/tripStore'
import { addAttachments, removeAttachments, returnToInbox } from './attachmentStore'
import { announce, move, SAVE_ERROR } from './capture'
import { closeAssign, type AssignRequest } from './overlays'
import { defaultDay, parseTargetKey, targetKey, UNASSIGNED, type Target } from './target'

const FIELD = 'mt-1 block h-11 w-full min-w-0 rounded-md border border-line-strong bg-surface px-3'

/** What can be picked once a day, or no day, is chosen. */
function choicesFor(trip: TripContents, dayId: string) {
  const day = trip.days.find((d) => d.id === dayId)
  const lastDate = day && (day.endDate ?? day.date)
  return [
    {
      label: day ? 'Cards' : 'Backlog',
      options: trip.cards
        .filter((card) => card.dayId === (day?.id ?? null))
        .map((card) => ({ value: targetKey({ type: 'CARD', id: card.id }), label: card.title })),
    },
    {
      label: 'Stays',
      options: trip.stays
        .filter((stay) => !day || (stay.checkInDate <= lastDate! && day.date <= stay.checkOutDate))
        .map((stay) => ({ value: targetKey({ type: 'STAY', id: stay.id }), label: stay.hotelName })),
    },
    {
      label: 'Research notes',
      options: trip.researchNotes.map((note) => ({
        value: targetKey({ type: 'RESEARCH', id: note.id }),
        label: note.title || 'Untitled note',
      })),
    },
  ].filter((group) => group.options.length > 0)
}

function startingChoice(request: AssignRequest, trip: TripContents): { dayId: string; item: string } {
  if (request.kind !== 'MOVE') return { dayId: defaultDay(trip.days, localToday())?.id ?? '', item: '' }
  const { from } = request
  if (from.type === 'DAY') return { dayId: from.id, item: '' }
  if (from.type === 'UNASSIGNED') return { dayId: '', item: '' }
  const dayId = from.type === 'CARD' ? trip.cards.find((card) => card.id === from.id)?.dayId : null
  return { dayId: dayId ?? '', item: targetKey(from) }
}

async function save(request: AssignRequest, target: Target, caption: string) {
  const { tripId } = request
  if (request.kind === 'MOVE') {
    return move(tripId, request.attachments.map((row) => row.id), request.from, target)
  }
  const shared = request.kind === 'SHARED' ? request.files : []
  const added = await addAttachments({
    tripId,
    files: request.files.map((file) =>
      file instanceof File ? { fileName: file.name, blob: file } : { fileName: file.fileName, blob: file.blob },
    ),
    target,
    caption,
    sharedIds: shared.map((file) => file.id),
  })
  const ids = added.map((row) => row.id)
  await announce('Attached to', tripId, target, {
    undo: async () => void (await (shared.length > 0 ? returnToInbox(ids, shared) : removeAttachments(ids))),
  })
}

function AssignForm({ request, trip }: { request: AssignRequest; trip: TripContents }) {
  const [choice, setChoice] = useState(() => startingChoice(request, trip))
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isMove = request.kind === 'MOVE'
  // Separate labels, so a list's options are not read out as part of its name.
  const dayField = useId()
  const itemField = useId()
  const groups = choicesFor(trip, choice.dayId)

  function chooseDay(dayId: string) {
    const stillThere = choicesFor(trip, dayId).some((group) => group.options.some((o) => o.value === choice.item))
    setChoice({ dayId, item: stillThere ? choice.item : '' })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const { dayId, item } = choice
    const target: Target = item ? parseTargetKey(item) : dayId ? { type: 'DAY', id: dayId } : UNASSIGNED
    try {
      await save(request, target, caption.trim())
      closeAssign()
    } catch (cause) {
      console.error('Could not save screenshots', cause)
      setError(SAVE_ERROR)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-4">
      {!isMove && (
        <label className="block text-[13px] font-semibold text-ink-2">
          Caption
          <input
            autoFocus
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            enterKeyHint="done"
            autoComplete="off"
            placeholder="Optional"
            className={`${FIELD} text-[15px] font-normal text-ink`}
          />
        </label>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={dayField} className="text-[13px] font-semibold text-ink-2">
            Day
          </label>
          <select
            id={dayField}
            value={choice.dayId}
            onChange={(event) => chooseDay(event.target.value)}
            className={`${FIELD} text-[15px] font-normal text-ink`}
          >
            <option value="">No day</option>
            {trip.days.map((day) => (
              <option key={day.id} value={day.id}>
                {formatDay(day.date)}
                {day.routeLabel && ` • ${day.routeLabel}`}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor={itemField} className="text-[13px] font-semibold text-ink-2">
            Card, stay or note
          </label>
          <select
            id={itemField}
            value={choice.item}
            onChange={(event) => setChoice({ ...choice, item: event.target.value })}
            className={`${FIELD} text-[15px] font-normal text-ink`}
          >
            <option value="">{choice.dayId ? 'The day itself' : 'Leave unassigned'}</option>
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
          {isMove ? 'Move' : 'Save'}
        </button>
        <button type="button" onClick={closeAssign} className={SECONDARY_BUTTON}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function titleFor({ kind, ...request }: AssignRequest): string {
  const count = 'files' in request ? request.files.length : request.attachments.length
  const what = count === 1 ? 'screenshot' : `${count} files`
  return { NEW: `Save ${what}`, SHARED: `Assign shared ${what}`, MOVE: `Move ${what}` }[kind]
}

export function AssignDialog({ request }: { request: AssignRequest }) {
  const trip = useLiveQuery(() => readTrip(request.tripId), [request.tripId])
  // Opened once the fields exist, so the caption takes focus.
  const dialog = useModal(trip !== undefined)

  const previews =
    request.kind === 'MOVE'
      ? request.attachments.map((row) => ({ key: row.id, name: row.fileName, blob: row.thumbnailBlob ?? row.blob }))
      : request.files.map((file, index) => ({
          key: String(index),
          name: file instanceof File ? file.name : file.fileName,
          blob: file instanceof File ? file : file.blob,
        }))

  return (
    <dialog
      ref={dialog}
      aria-labelledby="assign-title"
      onClose={closeAssign}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-line bg-surface p-5 text-ink shadow-lg backdrop:bg-overlay/60"
    >
      <h2 id="assign-title" className="text-[18px] font-semibold">
        {titleFor(request)}
      </h2>
      <ul className="mt-3 flex max-h-56 flex-wrap justify-center gap-2 overflow-y-auto rounded-md bg-hover p-2">
        {previews.map(({ key, name, blob }) => (
          <li key={key} className="min-w-0">
            <BlobThumbnail blob={blob} alt={name} large={previews.length === 1} />
          </li>
        ))}
      </ul>
      {trip && <AssignForm request={request} trip={trip} />}
    </dialog>
  )
}
