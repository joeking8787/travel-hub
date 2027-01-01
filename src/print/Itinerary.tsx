import { useState } from 'react'
import { flushSync } from 'react-dom'
import { STATUS } from '../planner/labels'
import { slotOf, SLOTS, sortCards } from '../planner/slots'
import { countDays, formatDay, formatDaySpan } from '../trips/dates'
import type { Attachment, Card, Day, Stay } from '../trips/model'
import { coversDay } from '../trips/stays'
import type { PrintRequest } from './request'
import { tripRoute } from './route'

/** An image with its caption, or just the name of a PDF or an image that cannot be shown. */
function Thumb({ item, url }: { item: Attachment; url: string | undefined }) {
  const [broken, setBroken] = useState(false)
  const name = item.caption || item.fileName
  if (!url || broken) return <figure className="self-end text-[8pt] wrap-anywhere">📄 {name}</figure>
  return (
    <figure className="max-w-[45mm] break-inside-avoid">
      <img
        src={url}
        alt=""
        // At once, so that it is done before the page is printed.
        onError={() => flushSync(() => setBroken(true))}
        className="max-h-[38mm] max-w-full border border-line object-contain"
      />
      <figcaption className="text-[8pt] wrap-anywhere text-ink-2">{name}</figcaption>
    </figure>
  )
}

function StayLine({ stay, isFirstNight }: { stay: Stay; isFirstNight: boolean }) {
  const details = isFirstNight && [
    `${formatDay(stay.checkInDate)} – ${formatDay(stay.checkOutDate)}`,
    stay.roomDetails,
    stay.breakfastIncluded && 'breakfast included',
    stay.freeCancellationDeadline && `free cancellation until ${formatDay(stay.freeCancellationDeadline)}`,
    stay.notes,
  ]
  return (
    <p className="wrap-anywhere whitespace-pre-line">
      <span className="font-bold">STAY: {stay.hotelName || 'Unnamed stay'}</span>
      {details && ` (${details.filter(Boolean).join(' • ')})`}
    </p>
  )
}

function CardLine({ card }: { card: Card }) {
  return (
    <li className="wrap-anywhere">
      {slotOf(card) === 'ACTIONS' && (card.isCompleted ? '☑ ' : '☐ ')}
      {card.exactTime && <span className="font-semibold tabular-nums">{card.exactTime} </span>}
      {card.title}
      {card.bookingStatus !== 'NONE' && <span className="font-semibold"> ({STATUS[card.bookingStatus].label})</span>}
      {card.subtitleOrNotes && <span className="block whitespace-pre-line text-ink-2">{card.subtitleOrNotes}</span>}
    </li>
  )
}

function PrintedDay({ day, isFirstDay, plan, urls }: { day: Day; isFirstDay: boolean } & PrintRequest) {
  const cards = plan.cards.filter((card) => card.dayId === day.id)
  const stays = plan.stays
    .filter((stay) => coversDay(stay, day))
    // A stay that began before the trip gets its details on the trip's first day.
    .map((stay) => ({ stay, isFirstNight: stay.checkInDate >= day.date || isFirstDay }))
  const stayIds = new Set(stays.filter(({ isFirstNight }) => isFirstNight).map(({ stay }) => stay.id))
  const cardIds = new Set(cards.map(({ id }) => id))
  const pictures = plan.attachments.filter(
    ({ dayId, cardId, stayId }) => dayId === day.id || (cardId && cardIds.has(cardId)) || (stayId && stayIds.has(stayId)),
  )
  return (
    <article className="grid break-inside-avoid grid-cols-[38mm_1fr] gap-x-[4mm] border-t border-line-strong py-[2.5mm]">
      <div className="wrap-anywhere">
        <h3 className="font-bold tabular-nums">{formatDaySpan(day)}</h3>
        <p>{day.routeLabel}</p>
      </div>
      <div className="min-w-0 space-y-[1.5mm]">
        {stays.map(({ stay, isFirstNight }) => (
          <StayLine key={stay.id} stay={stay} isFirstNight={isFirstNight} />
        ))}
        {SLOTS.map(({ id, label }) => {
          const inSlot = sortCards(cards.filter((card) => slotOf(card) === id))
          if (inSlot.length === 0) return null
          return (
            <div key={id} className="grid grid-cols-[28mm_1fr]">
              <h4 className="text-[8pt] leading-[15pt] font-bold text-ink-2 uppercase">{label}</h4>
              <ul>
                {inSlot.map((card) => (
                  <CardLine key={card.id} card={card} />
                ))}
              </ul>
            </div>
          )
        })}
        {pictures.length > 0 && (
          <div className="flex flex-wrap items-start gap-[3mm] pt-[1mm]">
            {pictures.map((item) => (
              <Thumb key={item.id} item={item} url={urls.get(item.id)} />
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

/** The full itinerary, laid out for paper. */
export function Itinerary({ plan, urls }: PrintRequest) {
  const { trip, parts, days } = plan
  const count = days.length > 0 ? countDays(days[0].date, days.at(-1)!.endDate ?? days.at(-1)!.date) + 1 : 0
  const facts = [trip.dateRangeLabel, count > 0 && `${count} ${count === 1 ? 'Day' : 'Days'}`, tripRoute(days).join(' → ')]
  return (
    <>
      <h1 className="text-[18pt] font-bold wrap-anywhere">{trip.title}</h1>
      <p className="mb-[4mm] wrap-anywhere">{facts.filter(Boolean).join(' • ')}</p>
      {days.length === 0 && <p>No days yet.</p>}
      {days.map((day, index) => {
        const part = parts.find(({ id }) => id === day.partId)
        const startsPart = part && days[index - 1]?.partId !== part.id
        return (
          <div key={day.id}>
            {startsPart && (
              <h2
                className="mt-[4mm] break-after-avoid border-b-2 pb-[1mm] text-[12pt] font-bold wrap-anywhere"
                style={{ borderColor: part.color }}
              >
                {part.title}
                {part.subtitle && <span className="font-normal"> ({part.subtitle})</span>}
              </h2>
            )}
            <PrintedDay day={day} isFirstDay={index === 0} plan={plan} urls={urls} />
          </div>
        )
      })}
    </>
  )
}
