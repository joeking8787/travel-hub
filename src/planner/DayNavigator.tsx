import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { PickerField } from '../components/fields'
import { InlineText } from '../components/InlineText'
import { formatDay } from '../trips/dates'
import type { Card, Day, Part, TripContents } from '../trips/model'
import { addDay, addPart, changeEnd, changeStart, removePart, updateItem, updateTrip } from '../trips/planStore'
import { readTrip } from '../trips/tripStore'
import { useDropPlace } from './drag'
import { backlogNote, perform } from './perform'
import { chooseDay } from './view'

const ADD =
  'flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1 rounded-md text-[13px] font-semibold text-brand hover:bg-brand-soft disabled:cursor-default disabled:text-muted md:min-h-9'

interface Props {
  plan: TripContents
  selected: Day | undefined
  onChoose?: () => void
}

function PartHeading({ part, isNew }: { part: Part; isNew: boolean }) {
  return (
    <div className="mt-2 flex items-start border-b-2" style={{ borderColor: part.color }}>
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <InlineText
          value={part.title}
          label="Edit part title"
          startOpen={isNew}
          onSave={(title) => perform(() => updateItem('parts', part.id, { title }))}
          className="text-[13px] font-bold"
        />
        {part.subtitle && (
          <InlineText
            value={part.subtitle}
            label="Edit part subtitle"
            placeholder=""
            onSave={(subtitle) => perform(() => updateItem('parts', part.id, { subtitle }))}
            className="text-[12px] text-muted"
          />
        )}
      </div>
      <button
        type="button"
        aria-label={`Remove ${part.title}`}
        title="Remove part (keeps its days)"
        onClick={() => void perform(() => removePart(part.id), () => `Removed ${part.title}. Its days are kept.`)}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-alert-soft hover:text-alert md:size-8"
      >
        <Trash2 aria-hidden className="size-4" />
      </button>
    </div>
  )
}

function DayButton({ day, cards, selected, onChoose }: { day: Day; cards: Card[]; selected: boolean; onChoose?: () => void }) {
  const dropProps = useDropPlace({ type: 'DAY', dayId: day.id })
  const unbooked = cards.filter((card) => card.bookingStatus === 'NOT_BOOKED').length
  return (
    <button
      type="button"
      {...dropProps}
      aria-label={`${formatDay(day.date)}, ${cards.length} ${cards.length === 1 ? 'item' : 'items'}${unbooked ? `, ${unbooked} not booked` : ''}`}
      aria-current={selected ? 'date' : undefined}
      onClick={() => {
        chooseDay(day.id)
        onChoose?.()
      }}
      className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left tabular-nums hover:bg-hover aria-[current=date]:bg-brand-soft aria-[current=date]:font-semibold aria-[current=date]:text-brand md:min-h-8"
    >
      <span className="shrink-0">{formatDay(day.date)}</span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-normal text-muted">{day.routeLabel}</span>
      {unbooked > 0 && <span aria-hidden title="Not booked" className="size-2 shrink-0 rounded-full bg-alert" />}
      <span className="text-[13px] font-normal text-muted">{cards.length || ''}</span>
    </button>
  )
}

/** The trip's title and dates, and its parts and days. */
export function DayNavigator({ plan, selected, onChoose }: Props) {
  const { trip, parts, days, cards } = plan
  const [oldParts, setOldParts] = useState<Set<string> | null>(null)
  const emptyParts = parts.filter((part) => !days.some((day) => day.partId === part.id))

  async function add(where: 'START' | 'END') {
    if (!(await perform(() => addDay(trip.id, where), () => 'Added a day'))) return
    const day = (await readTrip(trip.id))?.days.at(where === 'START' ? 0 : -1)
    if (day) chooseDay(day.id)
  }
  const heading = (part: Part) => <PartHeading part={part} isNew={oldParts !== null && !oldParts.has(part.id)} />

  return (
    <section aria-label="Days">
      <div className="flex">
        <InlineText
          value={trip.title}
          label="Edit trip title"
          onSave={(title) => perform(() => updateTrip(trip.id, { title }))}
          className="text-[16px] font-bold"
        />
      </div>
      <div className="mt-1 grid grid-cols-2 gap-2 md:grid-cols-1 md:gap-1">
        <PickerField
          type="date"
          label="Start date"
          value={trip.startDate}
          onSave={(date) =>
            perform(
              () => changeStart(trip.id, date!),
              () => (days.length > 0 ? `The plan now starts ${formatDay(date!)}. Recheck bookings and cancellation deadlines.` : null),
            )
          }
        />
        <PickerField
          type="date"
          label="End date"
          value={trip.endDate}
          onSave={(date) =>
            perform(() => changeEnd(trip.id, date!), (change) => `The trip now ends ${formatDay(date!)}.${backlogNote(change)}`)
          }
        />
      </div>
      {days.length > 0 && (
        <>
          <button type="button" aria-label="Add day at the start" onClick={() => void add('START')} className={`mt-2 w-full ${ADD}`}>
            <Plus aria-hidden className="size-4" />
            Day
          </button>
          <ol>
            {days.map((day, index) => {
              const part = parts.find((candidate) => candidate.id === day.partId)
              return (
                <li key={day.id}>
                  {part && part.id !== days[index - 1]?.partId && heading(part)}
                  <DayButton
                    day={day}
                    cards={cards.filter((card) => card.dayId === day.id)}
                    selected={day === selected}
                    onChoose={onChoose}
                  />
                </li>
              )
            })}
          </ol>
          {emptyParts.map((part) => (
            <div key={part.id}>{heading(part)}</div>
          ))}
          <div className="mt-2 flex gap-1 border-t border-line pt-1">
            <button
              type="button"
              aria-label="Add part"
              title={selected && `Start a part on ${formatDay(selected.date)}`}
              disabled={!selected}
              onClick={() => {
                setOldParts(new Set(parts.map((part) => part.id)))
                void perform(() => addPart(selected!.id), () => `Added a part from ${formatDay(selected!.date)}`)
              }}
              className={ADD}
            >
              <Plus aria-hidden className="size-4" />
              Part
            </button>
            <button type="button" aria-label="Add day at the end" onClick={() => void add('END')} className={ADD}>
              <Plus aria-hidden className="size-4" />
              Day
            </button>
          </div>
        </>
      )}
    </section>
  )
}
