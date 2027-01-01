import { CARD, CARD_BUTTON } from './styles'
import { countOf } from './TripCard'
import type { TripTile } from './useTripSummaries'

/** A trip that is over, or one that has no dates yet, in one line under its title. */
export function PastTripCard({ tile: { trip, phase, month, when, days, route }, onOpen }: { tile: TripTile; onOpen: () => void }) {
  const facts = phase === 'past' ? [month, days && countOf(days, 'day')] : [when, route]
  return (
    <li className={`px-4 py-2 ${CARD}`}>
      <button type="button" onClick={onOpen} className={`text-[16px] ${CARD_BUTTON}`}>
        <span className="line-clamp-2">{trip.title}</span>
      </button>
      <p className="truncate pb-1 text-[13px] text-muted tabular-nums">{facts.filter(Boolean).join(' · ')}</p>
    </li>
  )
}
