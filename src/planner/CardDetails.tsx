import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { FIELD, Labelled, PickerField, TextField } from '../components/fields'
import { formatDay } from '../trips/dates'
import { BOOKING_STATUSES, CATEGORIES, type Card, type Day } from '../trips/model'
import { removeCard, updateItem } from '../trips/planStore'
import { CATEGORY } from './labels'
import { sendToDay } from './moves'
import { perform } from './perform'
import { placeIn, slotOf, SLOTS, type Slot } from './slots'

type Fields = Parameters<typeof updateItem<'cards'>>[2]
export const saveCard = (card: Card, fields: Fields) => perform(() => updateItem('cards', card.id, fields))
/** A time, with the place in the day that goes with it. */
export const atTime = (card: Card, exactTime: string | null) => ({ exactTime, ...placeIn(slotOf(card), exactTime) })

export function cycleStatus(card: Card) {
  const next = (BOOKING_STATUSES.indexOf(card.bookingStatus) + 1) % BOOKING_STATUSES.length
  return saveCard(card, { bookingStatus: BOOKING_STATUSES[next] })
}

export function SlotSelect({ card, day, className }: { card: Card; day: Day; className: string }) {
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

export function DayOptions({ days, current }: { days: Day[]; current?: Day }) {
  return days.map((day) => (
    <option key={day.id} value={day.id}>
      {formatDay(day.date)}
      {day === current && ' (current)'}
    </option>
  ))
}

const MOVE =
  'flex size-11 cursor-pointer items-center justify-center rounded-md text-ink-2 hover:bg-hover disabled:cursor-default disabled:text-muted disabled:opacity-40'

interface Props {
  card: Card
  days: Day[]
  /** The ids of the cards without a time in the same slot, in order. */
  sequence: string[]
  /** One field to a line, for a narrow column. */
  narrow?: boolean
}

/** Everything about a card that is not edited in its row. */
export function CardDetails({ card, days, sequence, narrow = false }: Props) {
  const day = days.find(({ id }) => id === card.dayId)
  const position = sequence.indexOf(card.id) // -1 for a card with a time
  const save = (fields: Fields) => saveCard(card, fields)
  return (
    <div className={`grid gap-2 border-t border-line px-1.5 py-2 ${narrow ? 'w-full grid-cols-1' : 'grid-cols-2'}`}>
      <PickerField type="time" label="Time" value={card.exactTime} optional onSave={(time) => save(atTime(card, time))} />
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
          <Labelled label="Day" className="md:col-span-full">
            <select
              value={day.id}
              onChange={(event) => void sendToDay(card, days.find(({ id }) => id === event.target.value)!, null)}
              className={FIELD}
            >
              <DayOptions days={days} />
            </select>
          </Labelled>
          <Labelled label="Slot" className={narrow ? '' : 'md:hidden'}>
            <SlotSelect card={card} day={day} className={FIELD} />
          </Labelled>
        </>
      )}
      <div className="col-span-full">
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
  )
}
