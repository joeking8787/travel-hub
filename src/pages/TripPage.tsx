import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { DANGER_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { ErrorMessage } from '../components/ErrorMessage'
import { showToast } from '../components/Toast'
import { navigate } from '../routing'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { sameTarget, targetKey, targetOf, type Target } from '../attachments/target'
import { exportTrip, recordBackup } from '../trips/backup'
import { formatDay, formatTimestamp } from '../trips/dates'
import type { Attachment, BackupKind, Card, TripContents } from '../trips/model'
import { deleteTrip, getOpenTrip, readTrip, restoreTrip } from '../trips/tripStore'
import { EmptyPage } from './EmptyPage'

const STATUS: Record<Card['bookingStatus'], { label: string; style: string } | null> = {
  NONE: null,
  NOT_BOOKED: { label: 'Not Booked', style: 'border-alert-line bg-alert-soft text-alert' },
  BOOKED: { label: 'Booked', style: 'border-booked-line bg-booked-soft text-booked' },
  BUY_AT_VENUE: { label: 'Buy at Venue', style: 'border-venue-line bg-venue-soft text-venue' },
  PRE_ORDERED: { label: 'Pre-Ordered', style: 'border-booked-line bg-booked-soft text-booked' },
}

function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  // The browser reads the file after this returns, so give it plenty of time.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xs font-bold tracking-wider text-muted uppercase">{title}</h2>
      <div className="mt-2 rounded-lg border border-line bg-surface p-4 shadow-card">{children}</div>
    </section>
  )
}

const attachedTo = (attachments: Attachment[], target: Target) =>
  attachments.filter((item) => sameTarget(targetOf(item), target))

function CardList({ cards, attachments }: { cards: Card[]; attachments: Attachment[] }) {
  return (
    <ul>
      {cards.map((card) => {
        const status = STATUS[card.bookingStatus]
        const target: Target = { type: 'CARD', id: card.id }
        return (
          <li key={card.id} data-capture={targetKey(target)}>
            <div className="flex items-center gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                {card.exactTime && <span className="text-muted tabular-nums">{card.exactTime}</span>}
                <span className={`min-w-0 wrap-anywhere ${card.isCompleted ? 'text-muted line-through' : ''}`}>
                  {card.title}
                </span>
                {status && (
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.style}`}>
                    {status.label}
                  </span>
                )}
              </div>
              <CaptureButton target={target} label={`Add screenshot to ${card.title}`} />
            </div>
            <AttachmentStrip attachments={attachedTo(attachments, target)} />
          </li>
        )
      })}
    </ul>
  )
}

function Backup({ trip }: { trip: TripContents['trip'] }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(kind: BackupKind) {
    setBusy(true)
    setError(null)
    try {
      download(await exportTrip(trip.id, kind))
      await recordBackup(trip.id, kind)
    } catch (cause) {
      console.error('Could not make a backup', cause)
      setError('The backup couldn’t be made. Try the text-only backup, or free up some space on this device.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title="Backup">
      <p className="text-ink-2">Save a file you can keep, or open on another device.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void save('FULL')} className={SECONDARY_BUTTON}>
          <Download aria-hidden className="size-4" />
          Full backup
        </button>
        <button type="button" disabled={busy} onClick={() => void save('TEXT')} className={SECONDARY_BUTTON}>
          <Download aria-hidden className="size-4" />
          Text only
        </button>
      </div>
      <p className="mt-3 text-[13px] text-muted tabular-nums">
        Last backup:{' '}
        {trip.lastBackup
          ? `${formatTimestamp(trip.lastBackup.at)}${trip.lastBackup.kind === 'TEXT' ? ' (text only)' : ''}`
          : 'never'}
      </p>
      <ErrorMessage>{error}</ErrorMessage>
    </Section>
  )
}

export function TripPage() {
  const contents = useLiveQuery(async () => {
    const trip = await getOpenTrip()
    return (trip && (await readTrip(trip.id))) ?? null
  })
  const [error, setError] = useState<string | null>(null)
  if (contents === undefined) return null
  if (contents === null) return <EmptyPage title="Trip" description="Everything in the open trip, at a glance." />

  const { trip, parts, days, stays, cards, researchNotes, attachments } = contents
  const unassigned = attachments.filter((item) => item.targetType === 'UNASSIGNED')
  const backlog = cards.filter((card) => card.locationState === 'BACKLOG')
  const counts = [
    ['Days', days.length],
    ['Stays', stays.length],
    ['Backlog', backlog.length],
    ['Notes', researchNotes.length],
    ['Screenshots', attachments.length],
  ] as const

  async function remove() {
    try {
      const deleted = await deleteTrip(trip.id)
      navigate('home')
      if (deleted) showToast(`Deleted “${trip.title}”`, () => restoreTrip(deleted))
    } catch (cause) {
      console.error('Could not delete the trip', cause)
      setError('The trip couldn’t be deleted. Reload the app and try again.')
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-6 md:py-10">
      <h1 className="text-[22px] font-bold wrap-anywhere">{trip.title}</h1>
      <p className="mt-1 text-ink-2 tabular-nums">
        {[trip.dateRangeLabel || 'No dates yet', trip.routeBreadcrumbs.join(' → ')].filter(Boolean).join(' • ')}
      </p>
      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        {counts.map(([label, count]) => (
          <div key={label} className="flex flex-row-reverse items-baseline gap-1.5">
            <dt className="text-[13px] text-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>

      <Backup trip={trip} />

      {days.length > 0 && (
        <Section title="Days">
          <ol className="space-y-5">
            {days.map((day, index) => {
              const part = parts.find((p) => p.id === day.partId)
              const target: Target = { type: 'DAY', id: day.id }
              const startsPart = part && part.id !== days[index - 1]?.partId
              return (
                <li key={day.id} data-capture={targetKey(target)}>
                  {startsPart && (
                    <p className="mb-2 border-b border-line pb-1 text-[13px] font-semibold text-brand">
                      {part.title}
                      {part.subtitle && ` (${part.subtitle})`}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <h3 className="min-w-0 flex-1 font-semibold tabular-nums">
                      {formatDay(day.date)}
                      {day.endDate && ` – ${formatDay(day.endDate)}`}
                      {day.routeLabel && <span className="font-normal text-ink-2"> • {day.routeLabel}</span>}
                    </h3>
                    <CaptureButton target={target} label={`Add screenshot to ${formatDay(day.date)}`} />
                  </div>
                  <AttachmentStrip attachments={attachedTo(attachments, target)} />
                  <CardList cards={cards.filter((card) => card.dayId === day.id)} attachments={attachments} />
                </li>
              )
            })}
          </ol>
        </Section>
      )}

      {stays.length > 0 && (
        <Section title="Stays">
          <ul className="space-y-3">
            {stays.map((stay) => {
              const target: Target = { type: 'STAY', id: stay.id }
              return (
                <li key={stay.id} data-capture={targetKey(target)}>
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold wrap-anywhere">{stay.hotelName}</p>
                      <p className="text-[13px] text-ink-2 tabular-nums">
                        {[
                          `${formatDay(stay.checkInDate)} – ${formatDay(stay.checkOutDate)}`,
                          stay.roomDetails,
                          stay.breakfastIncluded && 'breakfast included',
                          stay.freeCancellationDeadline &&
                            `free cancellation until ${formatDay(stay.freeCancellationDeadline)}`,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                    <CaptureButton target={target} label={`Add screenshot to ${stay.hotelName}`} />
                  </div>
                  <AttachmentStrip attachments={attachedTo(attachments, target)} />
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      {backlog.length > 0 && (
        <Section title="Backlog">
          <CardList cards={backlog} attachments={attachments} />
        </Section>
      )}

      {researchNotes.length > 0 && (
        <Section title="Research notes">
          <ul>
            {researchNotes.map((note) => {
              const target: Target = { type: 'RESEARCH', id: note.id }
              return (
                <li key={note.id} data-capture={targetKey(target)}>
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 wrap-anywhere">{note.title}</span>
                    <CaptureButton target={target} label={`Add screenshot to ${note.title}`} />
                  </div>
                  <AttachmentStrip attachments={attachedTo(attachments, target)} />
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      {unassigned.length > 0 && (
        <Section title="Unassigned screenshots">
          <AttachmentStrip attachments={unassigned} />
        </Section>
      )}

      <ErrorMessage>{error}</ErrorMessage>
      <button type="button" onClick={() => void remove()} className={`mt-8 ${DANGER_BUTTON}`}>
        <Trash2 aria-hidden className="size-4" />
        Delete trip
      </button>
    </div>
  )
}
