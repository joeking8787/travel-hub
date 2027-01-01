import { ArrowLeft, Bus, Car, CarTaxiFront, Ellipsis, Footprints, Plane, Route, Ship, TrainFront, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { Checkbox } from '../components/fields'
import { InlineText } from '../components/InlineText'
import type { Attachment, Card, Day } from '../trips/model'
import { CardDetails, cycleStatus, saveCard } from './CardDetails'
import { useCardDrag } from './drag'
import { CATEGORY, STATUS } from './labels'
import { sendToBacklog, sendToDay } from './moves'
import { parseEntry, parsePlan, placeIn, slotOf, type Slot } from './slots'

/** The first that fits what was typed. `Drive to the airport` is a drive, so planes come last. */
const TRANSPORT: [RegExp, LucideIcon][] = [
  [/\b(taxi|cab|uber|grab)\b/i, CarTaxiFront],
  [/\b(train|rail|metro|subway|tram|shinkansen|monorail)\b/i, TrainFront],
  [/\b(bus|coach|shuttle)\b/i, Bus],
  [/\b(ferry|boat|ship|cruise)\b/i, Ship],
  [/\b(drive|car|parking|pick-?up)\b/i, Car],
  [/\b(walk|hike)\b/i, Footprints],
  [/\b(flight|fly|plane|airport)\b/i, Plane],
]

const TIMES: Slot[] = ['ANYTIME', 'MORNING', 'AFTERNOON', 'EVENING', 'SUPPER_NIGHT']
const SLOT_PILL: Partial<Record<Slot, { label: string; food?: string; style: string }>> = {
  ANYTIME: { label: 'Anytime', style: 'border-line-strong bg-surface text-muted' },
  MORNING: { label: 'Morning', style: 'border-venue-line bg-venue-soft text-venue' },
  AFTERNOON: { label: 'Afternoon', style: 'border-transit-line bg-transit-soft text-transit-ink' },
  EVENING: { label: 'Evening', food: 'Dinner', style: 'border-brand-line bg-brand-soft text-brand' },
  SUPPER_NIGHT: { label: 'Night', food: 'Supper', style: 'border-stay-line bg-stay-soft text-stay-ink' },
}
const FOOD_STYLE = 'border-food-line bg-food-soft text-food-ink'

const PILL =
  'mr-2 inline-flex cursor-pointer items-center rounded-[5px] border px-1.5 align-baseline text-[12px] leading-5 font-semibold whitespace-nowrap hover:brightness-95 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center'
/** For what is out of the way until the card is pointed at. */
const ON_CARD =
  'opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100 pointer-coarse:opacity-100'
const TOOL =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-brand-soft hover:text-brand pointer-coarse:size-11'

/** The pill that was just used. Its card may be drawn elsewhere by the time the change shows, which drops the focus. */
let used: { key: string; at: number } | null = null

function usePillFocus(key: string) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (used?.key === key && Date.now() - used.at < 1000 && document.activeElement === document.body) ref.current?.focus({ preventScroll: true })
  })
  return { ref, keep: () => (used = { key, at: Date.now() }) }
}

function SlotPill({ card, day }: { card: Card; day: Day }) {
  const { ref, keep } = usePillFocus(`slot ${card.id}`)
  const slot = slotOf(card)
  const pill = SLOT_PILL[slot]
  if (!pill) return null
  const food = card.category === 'FOOD' && pill.food
  const label = food || pill.label
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`Time of day: ${label}`}
      title="Change time of day"
      onClick={() => {
        keep()
        void sendToDay(card, day, TIMES[(TIMES.indexOf(slot) + 1) % TIMES.length])
      }}
      className={`${PILL} ${food ? FOOD_STYLE : pill.style}`}
    >
      {label}
    </button>
  )
}

function StatusPill({ card, loud }: { card: Card; loud: boolean }) {
  const { ref, keep } = usePillFocus(`status ${card.id}`)
  const status = STATUS[card.bookingStatus]
  const none = card.bookingStatus === 'NONE'
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`Booking: ${status.label}`}
      title="Change booking status"
      onClick={() => {
        keep()
        void cycleStatus(card)
      }}
      className={`${PILL} ${loud ? 'border-alert bg-alert text-[11px] tracking-wide text-surface uppercase' : status.style}`}
    >
      {none ? 'Status' : status.label}
    </button>
  )
}

interface Props {
  card: Card
  day: Day
  days: Day[]
  /** The ids of the cards without a time in the same slot, in order. */
  sequence: string[]
  attachments: Attachment[]
}

/** A card in a cell of the matrix. */
export function MatrixCard({ card, day, days, sequence, attachments }: Props) {
  const [open, setOpen] = useState(false)
  const { isDragging, dragProps } = useCardDrag(card, sequence[sequence.indexOf(card.id) + 1] ?? null, true)
  const target: Target = { type: 'CARD', id: card.id }
  const section = card.sectionGroup
  const urgent = section === 'ACTION_NOTES' && card.bookingStatus === 'NOT_BOOKED' && !card.isCompleted
  const Transport = TRANSPORT.find(([words]) => words.test(card.title))?.[1] ?? Route

  async function rename(text: string) {
    const { slot, category, exactTime, title } =
      section === 'PLANS_BOOKINGS' ? parsePlan(text) : { slot: null, category: null, ...parseEntry(text) }
    return saveCard(card, {
      title,
      ...(category && { category }),
      ...((slot || exactTime !== card.exactTime) && { exactTime, ...placeIn(slot ?? slotOf(card), exactTime) }),
    })
  }

  const look = {
    TRANSIT: 'rounded-lg border border-transit-line bg-transit-soft',
    PLANS_BOOKINGS: '',
    ACTION_NOTES: `rounded-lg border ${urgent ? 'border-alert-line bg-alert-soft text-alert' : 'border-venue-line bg-venue-soft'}`,
  }[section]

  return (
    <li
      data-capture={targetKey(target)}
      {...dragProps}
      className={`group/card relative leading-6 pointer-coarse:select-none ${look} ${
        section === 'PLANS_BOOKINGS' ? 'py-1 in-data-compact:py-0' : 'px-3 py-2 in-data-compact:px-2 in-data-compact:py-0.5'
      } ${isDragging ? 'opacity-50' : ''}`}
    >
      <div className="flex items-start gap-2.5">
        {section === 'TRANSIT' && <Transport aria-hidden className="mt-1 size-4 shrink-0 text-transit" />}
        {section === 'PLANS_BOOKINGS' && (
          <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-full ${CATEGORY[card.category].dot}`} />
        )}
        {section === 'ACTION_NOTES' && (
          <label className="flex h-6 shrink-0 cursor-pointer items-center pointer-coarse:size-11 pointer-coarse:justify-center">
            <Checkbox label={`Done: ${card.title}`} checked={card.isCompleted} onSave={(isCompleted) => saveCard(card, { isCompleted })} />
          </label>
        )}
        <div className="min-w-0 flex-1">
          {section === 'PLANS_BOOKINGS' && slotOf(card) !== 'ANYTIME' && <SlotPill card={card} day={day} />}
          {urgent && <StatusPill card={card} loud />}
          <InlineText
            flow
            value={card.exactTime ? `${card.exactTime} ${card.title}` : card.title}
            label={`Edit title: ${card.title}`}
            onSave={rename}
            className={`mr-2 tabular-nums ${card.isCompleted ? 'text-muted line-through' : ''}`}
          />
          {!urgent && card.bookingStatus !== 'NONE' && <StatusPill card={card} loud={false} />}
          {!open && card.subtitleOrNotes && (
            <p className="text-[13px] leading-5 wrap-anywhere whitespace-pre-line text-muted">{card.subtitleOrNotes}</p>
          )}
          <AttachmentStrip attachments={attachments.filter((item) => item.cardId === card.id)} size="size-10 pointer-coarse:size-11" />
        </div>
      </div>
      {/* Above the card rather than on it, so that it never covers a pill. */}
      <div
        className={`absolute right-1 bottom-full z-2 flex translate-y-1.5 items-center pl-1 rounded-md border border-line bg-surface shadow-card pointer-coarse:static pointer-coarse:translate-y-0 pointer-coarse:flex-wrap pointer-coarse:justify-end pointer-coarse:border-0 pointer-coarse:bg-transparent pointer-coarse:shadow-none ${ON_CARD} pointer-events-none group-hover/card:pointer-events-auto group-focus-within/card:pointer-events-auto pointer-coarse:pointer-events-auto`}
      >
        {section === 'PLANS_BOOKINGS' && slotOf(card) === 'ANYTIME' && <SlotPill card={card} day={day} />}
        {card.bookingStatus === 'NONE' && <StatusPill card={card} loud={false} />}
        <CaptureButton target={target} label={`Add screenshot to ${card.title}`} className={TOOL} />
        <button type="button" aria-label="Return to Backlog" title="Return to Backlog" onClick={() => void sendToBacklog(card)} className={TOOL}>
          <ArrowLeft aria-hidden className="size-4" />
        </button>
        <button type="button" aria-label="Details" title="Details" aria-expanded={open} onClick={() => setOpen(!open)} className={TOOL}>
          <Ellipsis aria-hidden className="size-5" />
        </button>
      </div>
      {open && <CardDetails card={card} days={days} sequence={sequence} narrow />}
    </li>
  )
}
