import { Camera } from 'lucide-react'
import { CATEGORY } from '../planner/labels'
import { slotOf } from '../planner/slots'
import type { Attachment, Card } from '../trips/model'
import { keyCards, needsBooking } from './weeks'

// One pair of colors per stay, in turn.
const RIBBONS = [
  'bg-ribbon-1 text-ribbon-1-ink',
  'bg-ribbon-2 text-ribbon-2-ink',
  'bg-ribbon-3 text-ribbon-3-ink',
  'bg-ribbon-4 text-ribbon-4-ink',
  'bg-ribbon-5 text-ribbon-5-ink',
]
export const ribbonStyle = (color: number) => RIBBONS[color % RIBBONS.length]

/** The main cards of a day, then what is unbooked and how many screenshots there are. Made of spans to fit in a button. */
export function DaySummary({ cards, attachments }: { cards: Card[]; attachments: Attachment[] }) {
  const { shown, more } = keyCards(cards)
  const unbooked = cards.filter(needsBooking).length
  return (
    <>
      {shown.map((card) => (
        <span
          key={card.id}
          className={`block truncate rounded-sm border border-l-4 border-line bg-surface px-1.5 py-0.5 text-[12px] ${CATEGORY[card.category].stripe}`}
        >
          {slotOf(card) === 'ACTIONS' && <span aria-hidden>☐ </span>}
          {card.exactTime && <span className="font-semibold tabular-nums">{card.exactTime} </span>}
          {card.title}
        </span>
      ))}
      {(more > 0 || unbooked > 0 || attachments.length > 0) && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tabular-nums">
          {more > 0 && <span className="text-muted">+{more} more</span>}
          {unbooked > 0 && (
            <span className="inline-flex items-center gap-1 text-alert">
              <span aria-hidden className="size-2 rounded-full bg-alert" />
              {unbooked}
              <span className="sr-only"> not booked</span>
            </span>
          )}
          {attachments.length > 0 && (
            <span className="inline-flex items-center gap-1 text-muted">
              <Camera aria-hidden className="size-3.5" />
              {attachments.length}
              <span className="sr-only"> {attachments.length === 1 ? 'screenshot' : 'screenshots'}</span>
            </span>
          )}
        </span>
      )}
    </>
  )
}
