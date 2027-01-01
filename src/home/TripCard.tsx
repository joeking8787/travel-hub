import { SECONDARY_BUTTON } from '../components/buttons'
import { CARD, CARD_BUTTON } from './styles'
import { TripCover } from './TripCover'
import type { TripTile } from './useTripSummaries'

export const countOf = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

interface Props {
  tile: TripTile
  onOpen: () => void
  onPlan: () => void
}

/** A trip that is coming up or under way. */
export function TripCard({ tile: { trip, when, route, days, countdown, counts, cover }, onOpen, onPlan }: Props) {
  const facts = [when, route, days && countOf(days, 'day')].filter(Boolean)
  const pills = [
    countOf(counts.stays, 'Stay'),
    counts.backlog > 0 && countOf(counts.backlog, 'Backlog', 'Backlog'),
    counts.notes > 0 && countOf(counts.notes, 'Note'),
  ].filter((pill) => pill !== false)
  return (
    <li className={`p-4 md:p-5 ${CARD}`}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className={`text-[20px] ${CARD_BUTTON}`}>
            <span className="line-clamp-2">{trip.title}</span>
          </button>
          <p className="text-[14px] wrap-anywhere text-muted tabular-nums">{facts.join(' • ')}</p>
          {countdown && (
            <p className="mt-3 inline-block rounded-full border border-booked-line bg-booked-soft px-2.5 py-0.5 text-xs font-semibold text-booked tabular-nums">
              {countdown}
            </p>
          )}
        </div>
        <TripCover colors={cover} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <ul aria-label={`In ${trip.title}`} className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <li
              key={pill}
              className="rounded-full border border-line bg-drawer px-2.5 py-0.5 text-xs font-semibold text-ink-2 tabular-nums"
            >
              {pill}
            </li>
          ))}
        </ul>
        <button
          type="button"
          aria-label={`View itinerary: ${trip.title}`}
          onClick={onPlan}
          className={`relative text-[14px] ${SECONDARY_BUTTON}`}
        >
          View itinerary
        </button>
      </div>
    </li>
  )
}
