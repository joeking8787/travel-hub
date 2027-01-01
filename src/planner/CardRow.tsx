import { Ellipsis, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { Checkbox, FIELD, Labelled, PickerField, TextField } from '../components/fields'
import { InlineText } from '../components/InlineText'
import { BOOKING_STATUSES, CATEGORIES, type Attachment, type Card } from '../trips/model'
import { moveCard, removeCard, updateItem } from '../trips/planStore'
import { CATEGORY, STATUS } from './labels'
import { perform } from './perform'
import { parseEntry, placeIn, slotLabel, slotOf, SLOTS, type Slot } from './slots'

function SlotSelect({ card, className }: { card: Card; className: string }) {
  return (
    <select
      aria-label="Slot"
      value={slotOf(card)}
      onChange={(event) => {
        const slot = event.target.value as Slot
        void perform(
          () => moveCard(card.id, slot),
          ({ droppedTime }) => `Moved to ${slotLabel(slot)}${droppedTime ? `, without its ${droppedTime} time` : ''}`,
        )
      }}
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

export function CardRow({ card, attachments }: { card: Card; attachments: Attachment[] }) {
  const [open, setOpen] = useState(false)
  const target: Target = { type: 'CARD', id: card.id }
  const status = STATUS[card.bookingStatus]
  const save = (fields: Parameters<typeof updateItem<'cards'>>[2]) => perform(() => updateItem('cards', card.id, fields))
  const atTime = (exactTime: string | null) => ({ exactTime, ...placeIn(slotOf(card), exactTime) })

  return (
    <li
      data-capture={targetKey(target)}
      className={`rounded-lg border border-l-4 border-line bg-surface px-2 py-1 shadow-card ${CATEGORY[card.category].stripe}`}
    >
      <div className="flex items-start gap-1">
        {slotOf(card) === 'ACTIONS' && (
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
        <SlotSelect
          card={card}
          className="hidden h-7 cursor-pointer rounded-full border border-line bg-surface px-2 text-[11px] font-semibold text-muted hover:text-ink md:block"
        />
        {!open && card.subtitleOrNotes && (
          <p className="w-full pb-1.5 text-[13px] wrap-anywhere whitespace-pre-line text-ink-2">{card.subtitleOrNotes}</p>
        )}
      </div>
      <AttachmentStrip attachments={attachments.filter((item) => item.cardId === card.id)} />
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
          <Labelled label="Slot" className="col-span-2 md:hidden">
            <SlotSelect card={card} className={FIELD} />
          </Labelled>
          <div className="col-span-2">
            <TextField label="Notes" value={card.subtitleOrNotes} multiline onSave={(subtitleOrNotes) => save({ subtitleOrNotes })} />
          </div>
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
