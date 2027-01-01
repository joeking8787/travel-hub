import { BedDouble, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { InlineText } from '../components/InlineText'
import { formatDay } from '../trips/dates'
import type { Day, Stay, TripContents } from '../trips/model'
import { removeDay, updateItem } from '../trips/planStore'
import { backlogNote, perform } from './perform'
import { slotOf, SLOTS } from './slots'
import { SlotSection } from './SlotSection'

interface Props {
  day: Day
  plan: TripContents
  onOpenStay: (id: string) => void
  onAddStay: (date: string) => void
}

export const dayElementId = (id: string) => `day-${id}`

/** Whether any night of the day is spent at the stay. */
const coversDay = (stay: Stay, day: Day) => stay.checkInDate <= (day.endDate ?? day.date) && stay.checkOutDate > day.date

function StayBanner({ stay, onOpen }: { stay: Stay; onOpen: () => void }) {
  const name = stay.hotelName || 'Unnamed stay'
  const details = [
    stay.roomDetails,
    stay.breakfastIncluded && 'Breakfast',
    `${formatDay(stay.checkInDate)} – ${formatDay(stay.checkOutDate)}`,
  ]
  return (
    <button
      type="button"
      aria-label={`Stay: ${name}`}
      data-capture={targetKey({ type: 'STAY', id: stay.id })}
      onClick={onOpen}
      className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border border-brand-line bg-brand-soft px-3 py-1.5 text-left hover:border-brand"
    >
      <BedDouble aria-hidden className="size-5 shrink-0 text-brand" />
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="font-semibold">{name}</span>
        <span className="text-[13px] text-ink-2 tabular-nums"> • {details.filter(Boolean).join(' • ')}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
    </button>
  )
}

export function DayView({ day, plan, onOpenStay, onAddStay }: Props) {
  const { days, cards, stays, attachments } = plan
  const target: Target = { type: 'DAY', id: day.id }
  const label = formatDay(day.date) + (day.endDate ? ` – ${formatDay(day.endDate)}` : '')
  const mine = cards.filter((card) => card.dayId === day.id)
  const dayStays = stays.filter((stay) => coversDay(stay, day))
  const atAnEnd = days.length > 1 && (day === days[0] || day === days.at(-1))

  return (
    <article
      id={dayElementId(day.id)}
      data-day={day.id}
      data-capture={targetKey(target)}
      aria-label={label}
      className="scroll-mt-[116px] rounded-lg border border-line bg-backdrop p-3 md:p-4"
    >
      <div className="flex items-center gap-1">
        <h2 className="min-w-0 flex-1 text-[18px] font-semibold tabular-nums">{label}</h2>
        <CaptureButton target={target} label={`Add screenshot to ${label}`} />
        {atAnEnd && (
          <button
            type="button"
            aria-label={`Remove ${label}`}
            title="Remove day"
            onClick={() => void perform(() => removeDay(day.id), (change) => `Removed ${label}.${backlogNote(change)}`)}
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-alert-soft hover:text-alert"
          >
            <Trash2 aria-hidden className="size-5" />
          </button>
        )}
      </div>
      <div className="-ml-1.5 flex">
        <InlineText
          value={day.routeLabel}
          label="Edit route"
          placeholder="City A -> City B"
          onSave={(text) => perform(() => updateItem('days', day.id, { routeLabel: text.replace(/\s*->\s*/g, ' → ') }))}
          className="text-ink-2"
        />
      </div>
      <div className="mt-1 space-y-1.5">
        {dayStays.map((stay) => (
          <StayBanner key={stay.id} stay={stay} onOpen={() => onOpenStay(stay.id)} />
        ))}
        {dayStays.length === 0 && (
          <button
            type="button"
            onClick={() => onAddStay(day.date)}
            className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[13px] font-semibold text-brand hover:bg-brand-soft md:min-h-8"
          >
            <Plus aria-hidden className="size-4" />
            Add stay
          </button>
        )}
      </div>
      <AttachmentStrip attachments={attachments.filter((item) => item.dayId === day.id)} />
      <div className="mt-2 space-y-2">
        {SLOTS.map(({ id, hint }) => {
          const inSlot = mine.filter((card) => slotOf(card) === id)
          if (id === 'ANYTIME' && inSlot.length === 0) return null
          return <SlotSection key={id} day={day} days={days} slot={id} hint={hint} cards={inSlot} attachments={attachments} />
        })}
      </div>
    </article>
  )
}
