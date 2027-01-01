import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Ellipsis, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { Checkbox, FIELD, Labelled, PickerField, TextField } from '../components/fields'
import { InlineText } from '../components/InlineText'
import { formatDay } from '../trips/dates'
import { BOOKING_STATUSES, CATEGORIES, type Attachment, type Card, type Day } from '../trips/model'
import { removeCard, updateItem } from '../trips/planStore'
import { useCardDrag } from './drag'
import { CATEGORY, STATUS } from './labels'
import { sendToBacklog, sendToDay } from './moves'
import { perform } from './perform'
import { parseEntry, placeIn, slotOf, SLOTS, type Slot } from './slots'

function SlotSelect({ card, day, className }: { card: Card; day: Day; className: string }) {
  return (
    <select
      aria-label="Slot"
      value={slotOf(card)}
      onChange={(event) => void sendToDay(card, day, event.target.value as Slot)}
      className={className}
    >
      {SLOTS.map(({ id, label }) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  )
}

function DayOptions({ days, current }: { days: Day[]; current?: Day }) {
  return days.map((day) => (
    <option key={day.id} value={day.id}>
      {formatDay(day.date)}
      {day === current && ' (current)'}
    </option>
  ))
}

/** Gives a backlog card a day and a slot: two taps for the current day. */
function AssignMenu({ card, days, current }: { card: Card; days: Day[]; current: Day | undefined }) {
  const [dayId, setDayId] = useState<string | null>(null)
  const day = days.find(({ id }) => id === dayId) ?? current ?? days[0]
  return (
    <div role="group" aria-label={`Assign ${card.title}`} className="space-y-2 border-t border-line px-1.5 py-2">
      <Labelled label="Day">
        <select value={day.id} onChange={(event) => setDayId(event.target.value)} className={FIELD}>
          <DayOptions days={days} current={current} />
        </select>
      </Labelled>
      <div className="grid grid-cols-2 gap-1.5">
        {SLOTS.filter(({ id }) => id !== 'ANYTIME').map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => void sendToDay(card, day, id)}
            className="min-h-11 cursor-pointer rounded-md border border-brand-line bg-brand-soft px-2 text-[13px] font-semibold text-brand hover:border-brand lg:min-h-9"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

interface Props {
  card: Card
  days: Day[]
  /** The day a backlog card is offered first. */
  current?: Day
  /** The ids of the cards without a time in the same slot, in order. */
  sequence?: string[]
  attachments: Attachment[]
}

const NO_CARDS: string[] = []
const MOVE =
  'flex size-11 cursor-pointer items-center justify-center rounded-md text-ink-2 hover:bg-hover disabled:cursor-default disabled:text-muted disabled:opacity-40'

/** A card on a day or in the backlog. */
export function CardRow({ card, days, current, sequence = NO_CARDS, attachments }: Props) {
  const [open, setOpen] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const position = sequence.indexOf(card.id) // -1 for a card with a time
  const { isDragging, dragProps } = useCardDrag(card, sequence[position + 1] ?? null)
  const day = days.find(({ id }) => id === card.dayId)
  const isTodo = slotOf(card) === 'ACTIONS' || (!day && card.category === 'TODO')
  const target: Target = { type: 'CARD', id: card.id }
  const status = STATUS[card.bookingStatus]
  const save = (fields: Parameters<typeof updateItem<'cards'>>[2]) => perform(() => updateItem('cards', card.id, fields))
  const atTime = (exactTime: string | null) => ({ exactTime, ...placeIn(slotOf(card), exactTime) })

  return (
    <li
      data-capture={targetKey(target)}
      {...dragProps}
      className={`relative rounded-lg border border-l-4 border-line bg-surface px-2 py-1 shadow-card pointer-coarse:select-none ${CATEGORY[card.category].stripe} ${isDragging ? 'opacity-50' : ''}`}
    >
      <div className="flex items-start gap-1">
        {isTodo && (
          <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center md:size-8">
            <Checkbox label={`Done: ${card.title}`} checked={card.isCompleted} onSave={(isCompleted) => save({ isCompleted })} />
          </label>
        )}
        <div className="flex min-w-0 flex-1 items-baseline">
          {card.exactTime && <span className="shrink-0 pl-1.5 font-semibold text-ink-2 tabular-nums">{card.exactTime}</span>}
          <InlineText
            value={card.title}
            label={`Edit title: ${card.title}`}
            onSave={(text) => {
              const { exactTime, title } = parseEntry(text)
              return save({ title, ...(exactTime && atTime(exactTime)) })
            }}
            className={`font-medium ${card.isCompleted ? 'text-muted line-through' : ''}`}
          />
        </div>
        <CaptureButton
          target={target}
          label={`Add screenshot to ${card.title}`}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-brand-soft hover:text-brand md:size-8"
        />
        <button
          type="button"
          aria-label="Details"
          title="Details"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-hover md:size-8"
        >
          <Ellipsis aria-hidden className="size-5" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 pl-1.5">
        <button
          type="button"
          aria-label={`Booking: ${status.label}`}
          title="Change booking status"
          onClick={() => {
            const next = (BOOKING_STATUSES.indexOf(card.bookingStatus) + 1) % BOOKING_STATUSES.length
            void save({ bookingStatus: BOOKING_STATUSES[next] })
          }}
          className="flex min-h-11 min-w-11 cursor-pointer items-center md:min-h-7"
        >
          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.style}`}>{status.label}</span>
        </button>
        {day ? (
          <>
            <SlotSelect
              card={card}
              day={day}
              className="hidden h-7 cursor-pointer rounded-full border border-line bg-surface px-2 text-[11px] font-semibold text-muted hover:text-ink md:block"
            />
            <button
              type="button"
              aria-label="Return to Backlog"
              title="Return to Backlog"
              onClick={() => void sendToBacklog(card)}
              className="ml-auto flex size-11 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-brand-soft hover:text-brand md:size-8"
            >
              <ArrowLeft aria-hidden className="size-4" />
            </button>
          </>
        ) : (
          days.length > 0 && (
            <button
              type="button"
              aria-expanded={assigning}
              onClick={() => setAssigning(!assigning)}
              className="ml-auto flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-brand hover:bg-brand-soft lg:min-h-8"
            >
              Assign
              <ArrowRight aria-hidden className="size-4" />
            </button>
          )
        )}
        {!open && card.subtitleOrNotes && (
          <p className="w-full pb-1.5 text-[13px] wrap-anywhere whitespace-pre-line text-ink-2">{card.subtitleOrNotes}</p>
        )}
      </div>
      <AttachmentStrip attachments={attachments.filter((item) => item.cardId === card.id)} />
      {assigning && !day && days.length > 0 && <AssignMenu card={card} days={days} current={current} />}
      {open && (
        <div className="grid grid-cols-2 gap-2 border-t border-line px-1.5 py-2">
          <PickerField type="time" label="Time" value={card.exactTime} optional onSave={(time) => save(atTime(time))} />
          <Labelled label="Category">
            <select
              value={card.category}
              onChange={(event) => void save({ category: event.target.value as Card['category'] })}
              className={FIELD}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY[category].label}
                </option>
              ))}
            </select>
          </Labelled>
          {day && (
            <>
              <Labelled label="Day" className="md:col-span-2">
                <select
                  value={day.id}
                  onChange={(event) => void sendToDay(card, days.find(({ id }) => id === event.target.value)!, null)}
                  className={FIELD}
                >
                  <DayOptions days={days} />
                </select>
              </Labelled>
              <Labelled label="Slot" className="md:hidden">
                <SlotSelect card={card} day={day} className={FIELD} />
              </Labelled>
            </>
          )}
          <div className="col-span-2">
            <TextField label="Notes" value={card.subtitleOrNotes} multiline onSave={(subtitleOrNotes) => save({ subtitleOrNotes })} />
          </div>
          {day && position >= 0 && sequence.length > 1 && (
            <div className="order-last flex justify-self-end">
              <button
                type="button"
                aria-label="Move up"
                title="Move up"
                disabled={position === 0}
                onClick={() => void sendToDay(card, day, slotOf(card), sequence[position - 1])}
                className={MOVE}
              >
                <ArrowUp aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Move down"
                title="Move down"
                disabled={position === sequence.length - 1}
                onClick={() => void sendToDay(card, day, slotOf(card), sequence[position + 2] ?? null)}
                className={MOVE}
              >
                <ArrowDown aria-hidden className="size-4" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => void perform(() => removeCard(card.id), () => `Deleted “${card.title}”`)}
            className="flex min-h-11 cursor-pointer items-center gap-2 justify-self-start rounded-md px-2 font-semibold text-alert hover:bg-alert-soft"
          >
            <Trash2 aria-hidden className="size-4" />
            Delete
          </button>
        </div>
      )}
    </li>
  )
}
