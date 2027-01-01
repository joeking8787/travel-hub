import { ArrowLeft, ArrowRight, Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { Checkbox, FIELD, Labelled } from '../components/fields'
import { InlineText } from '../components/InlineText'
import type { Attachment, Card, Day } from '../trips/model'
import { atTime, CardDetails, cycleStatus, DayOptions, saveCard, SlotSelect } from './CardDetails'
import { useCardDrag } from './drag'
import { CATEGORY, STATUS } from './labels'
import { sendToBacklog, sendToDay } from './moves'
import { parseEntry, slotOf, SLOTS } from './slots'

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

  return (
    <li
      data-capture={targetKey(target)}
      {...dragProps}
      className={`relative rounded-lg border border-l-4 border-line bg-surface px-2 py-1 shadow-card pointer-coarse:select-none ${CATEGORY[card.category].stripe} ${isDragging ? 'opacity-50' : ''}`}
    >
      <div className="flex items-start gap-1">
        {isTodo && (
          <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center md:size-8">
            <Checkbox label={`Done: ${card.title}`} checked={card.isCompleted} onSave={(isCompleted) => saveCard(card, { isCompleted })} />
          </label>
        )}
        <div className="flex min-w-0 flex-1 items-baseline">
          {card.exactTime && <span className="shrink-0 pl-1.5 font-semibold text-ink-2 tabular-nums">{card.exactTime}</span>}
          <InlineText
            value={card.title}
            label={`Edit title: ${card.title}`}
            onSave={(text) => {
              const { exactTime, title } = parseEntry(text)
              return saveCard(card, { title, ...(exactTime && atTime(card, exactTime)) })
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
          onClick={() => void cycleStatus(card)}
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
      {open && <CardDetails card={card} days={days} sequence={sequence} />}
    </li>
  )
}
