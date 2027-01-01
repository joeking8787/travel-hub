import { BedDouble, LayoutList } from 'lucide-react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { PRIMARY_BUTTON } from '../components/buttons'
import { Sheet } from '../components/Sheet'
import { CATEGORY, STATUS } from '../planner/labels'
import { slotOf, SLOTS, sortCards } from '../planner/slots'
import { formatDay, formatDaySpan } from '../trips/dates'
import type { Attachment, Card, Day, Stay, TripContents } from '../trips/model'
import { coversDay } from '../trips/stays'
import { openInPlanner } from './openInPlanner'

function StayRow({ stay, attachments }: { stay: Stay; attachments: Attachment[] }) {
  const target: Target = { type: 'STAY', id: stay.id }
  const name = stay.hotelName || 'Unnamed stay'
  const details = [
    `${formatDay(stay.checkInDate)} – ${formatDay(stay.checkOutDate)}`,
    stay.roomDetails,
    stay.breakfastIncluded && 'Breakfast',
    stay.freeCancellationDeadline && `Free cancellation until ${formatDay(stay.freeCancellationDeadline)}`,
  ]
  return (
    <div data-capture={targetKey(target)} className="rounded-md border border-brand-line bg-brand-soft py-1 pl-3">
      <div className="flex items-center gap-2">
        <BedDouble aria-hidden className="size-5 shrink-0 text-brand" />
        <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{name}</span>
        <CaptureButton target={target} label={`Add screenshot to ${name}`} />
      </div>
      <p className="pr-3 pb-1 text-[13px] wrap-anywhere text-ink-2 tabular-nums">{details.filter(Boolean).join(' • ')}</p>
      {stay.notes && <p className="pr-3 pb-1 text-[13px] wrap-anywhere whitespace-pre-line text-ink-2">{stay.notes}</p>}
      <AttachmentStrip attachments={attachments.filter((item) => item.stayId === stay.id)} />
    </div>
  )
}

function CardItem({ card, attachments }: { card: Card; attachments: Attachment[] }) {
  const target: Target = { type: 'CARD', id: card.id }
  const status = card.bookingStatus === 'NONE' ? null : STATUS[card.bookingStatus]
  return (
    <li
      data-capture={targetKey(target)}
      className={`rounded-lg border border-l-4 border-line bg-surface pl-3 ${CATEGORY[card.category].stripe}`}
    >
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-1">
          {card.exactTime && <span className="font-semibold text-ink-2 tabular-nums">{card.exactTime}</span>}
          <span className={`min-w-0 font-medium wrap-anywhere ${card.isCompleted ? 'text-muted line-through' : ''}`}>{card.title}</span>
          {status && <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.style}`}>{status.label}</span>}
        </div>
        <CaptureButton target={target} label={`Add screenshot to ${card.title}`} />
      </div>
      {card.subtitleOrNotes && (
        <p className="pr-3 pb-2 text-[13px] wrap-anywhere whitespace-pre-line text-ink-2">{card.subtitleOrNotes}</p>
      )}
      <AttachmentStrip attachments={attachments.filter((item) => item.cardId === card.id)} />
    </li>
  )
}

/** Everything about one day, to read. Screenshots can be added, but the plan is edited in Planner. */
export function DayPeek({ day, plan, onClose }: { day: Day; plan: TripContents; onClose: () => void }) {
  const { parts, stays, attachments } = plan
  const target: Target = { type: 'DAY', id: day.id }
  const label = formatDaySpan(day)
  const cards = plan.cards.filter((card) => card.dayId === day.id)
  const part = parts.find(({ id }) => id === day.partId)
  return (
    <Sheet title={label} side capture={targetKey(target)} onClose={onClose}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 wrap-anywhere">
          {part && <p className="text-xs font-bold tracking-wider text-muted">{part.title}</p>}
          {day.routeLabel && <p className="text-ink-2">{day.routeLabel}</p>}
        </div>
        <CaptureButton target={target} label={`Add screenshot to ${label}`} />
      </div>
      <button type="button" onClick={() => openInPlanner(day)} className={`my-2 w-full ${PRIMARY_BUTTON}`}>
        <LayoutList aria-hidden className="size-4" />
        Open in Planner
      </button>
      <AttachmentStrip attachments={attachments.filter((item) => item.dayId === day.id)} />
      <div className="mt-2 space-y-2">
        {stays
          .filter((stay) => coversDay(stay, day))
          .map((stay) => (
            <StayRow key={stay.id} stay={stay} attachments={attachments} />
          ))}
      </div>
      {cards.length === 0 && <p className="mt-4 text-muted">Nothing planned yet.</p>}
      {SLOTS.map(({ id, label: title }) => {
        const inSlot = sortCards(cards.filter((card) => slotOf(card) === id))
        if (inSlot.length === 0) return null
        return (
          <section key={id} aria-label={title} className="mt-4">
            <h3 className="mb-1 text-xs font-bold tracking-wider text-muted uppercase">{title}</h3>
            <ul className="space-y-1.5">
              {inSlot.map((card) => (
                <CardItem key={card.id} card={card} attachments={attachments} />
              ))}
            </ul>
          </section>
        )
      })}
    </Sheet>
  )
}
