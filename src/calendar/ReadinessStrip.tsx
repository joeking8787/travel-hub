import { Camera, CircleAlert, CircleCheck, Clock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { openViewer } from '../attachments/overlays'
import { Sheet } from '../components/Sheet'
import { formatDay, formatShortDay } from '../trips/dates'
import type { Day, TripContents } from '../trips/model'
import { dayOn, readiness } from './weeks'
import { openInPlanner } from './openInPlanner'

const CHIP = 'inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-4 text-[13px] font-semibold tabular-nums md:min-h-9'

function Row({ title, detail, day }: { title: string; detail: string; day: Day | undefined }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => openInPlanner(day)}
        className="flex min-h-11 w-full cursor-pointer flex-col justify-center rounded-md px-2 py-1.5 text-left hover:bg-hover"
      >
        <span className="font-medium wrap-anywhere">{title}</span>
        <span className="text-[13px] text-muted tabular-nums">{detail}</span>
      </button>
    </li>
  )
}

const List = ({ children }: { children: ReactNode }) => <ul className="-mx-2 mt-2 divide-y divide-line">{children}</ul>

/** What still needs attention before the trip. */
export function ReadinessStrip({ plan, today }: { plan: TripContents; today: string }) {
  const [listed, setListed] = useState<'BOOKINGS' | 'DEADLINES' | null>(null)
  const { notBooked, deadlines } = readiness(plan, today)
  const { attachments } = plan
  const next = deadlines[0]
  return (
    <section aria-label="Readiness" className="flex flex-wrap gap-2">
      {notBooked.length > 0 ? (
        <button
          type="button"
          onClick={() => setListed('BOOKINGS')}
          className={`${CHIP} cursor-pointer border-alert-line bg-alert-soft text-alert hover:border-alert`}
        >
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          {notBooked.length} Not Booked
        </button>
      ) : (
        <p className={`${CHIP} border-booked-line bg-booked-soft text-booked`}>
          <CircleCheck aria-hidden className="size-4 shrink-0" />
          Nothing left to book
        </p>
      )}
      {next && (
        <button
          type="button"
          onClick={() => setListed('DEADLINES')}
          className={`${CHIP} cursor-pointer border-venue-line bg-venue-soft text-venue hover:border-venue`}
        >
          <Clock aria-hidden className="size-4 shrink-0" />
          <span className="truncate">
            Cancel by {formatShortDay(next.freeCancellationDeadline!)}: {next.hotelName || 'Unnamed stay'}
          </span>
          {deadlines.length > 1 && <span className="shrink-0">+{deadlines.length - 1}</span>}
        </button>
      )}
      {attachments.length > 0 && (
        <button
          type="button"
          onClick={() => openViewer(attachments.map(({ id }) => id), attachments[0].id)}
          className={`${CHIP} cursor-pointer border-line-strong bg-surface text-ink-2 hover:bg-hover`}
        >
          <Camera aria-hidden className="size-4 shrink-0" />
          {attachments.length} Offline {attachments.length === 1 ? 'Screenshot' : 'Screenshots'}
        </button>
      )}
      {listed === 'BOOKINGS' && (
        <Sheet title="Not booked yet" onClose={() => setListed(null)}>
          <List>
            {notBooked.map(({ card, day }) => (
              <Row
                key={card.id}
                title={card.title}
                detail={[day ? formatDay(day.date) : 'Backlog', card.exactTime].filter(Boolean).join(' • ')}
                day={day}
              />
            ))}
          </List>
        </Sheet>
      )}
      {listed === 'DEADLINES' && (
        <Sheet title="Free cancellation ends" onClose={() => setListed(null)}>
          <List>
            {deadlines.map((stay) => (
              <Row
                key={stay.id}
                title={stay.hotelName || 'Unnamed stay'}
                detail={formatDay(stay.freeCancellationDeadline!)}
                day={dayOn(plan.days, stay.checkInDate)}
              />
            ))}
          </List>
        </Sheet>
      )}
    </section>
  )
}
