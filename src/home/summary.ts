import { countDays, formatMonth, formatRange } from '../trips/dates'
import { PART_COLORS, type Trip } from '../trips/model'

export type TripPhase = 'now' | 'upcoming' | 'past' | 'draft'

export interface TripCounts {
  stays: number
  backlog: number
  notes: number
}

/** What the landing page says about a trip. */
export interface TripSummary {
  trip: Trip
  phase: TripPhase
  /** `null` for a draft. */
  days: number | null
  /** The dates, or `No dates yet`. */
  when: string
  /** `Nov 2026`, or nothing for a draft. */
  month: string
  /** `Larkspur → Mossgate` */
  route: string
  /** `In 31 days`, `Tomorrow`, `Today`, `Day 3 of 5`, or `null` for a trip that is over or has no dates. */
  countdown: string | null
  counts: TripCounts
}

export const FILTERS = ['all', 'upcoming', 'past', 'drafts'] as const
export type TripFilter = (typeof FILTERS)[number]

/** An imported trip may have only one of its dates. */
const span = ({ startDate, endDate }: Trip) => startDate && { start: startDate, end: endDate ?? startDate }

export function phaseOf(trip: Trip, today: string): TripPhase {
  const dates = span(trip)
  if (!dates) return 'draft'
  if (dates.end < today) return 'past'
  return dates.start <= today ? 'now' : 'upcoming'
}

const MAX_STOPS = 4

/** The stops in order, without repeats or the way back to the first one. */
export function routeLabel(breadcrumbs: string[]): string {
  const named = breadcrumbs.map((stop) => stop.trim()).filter(Boolean)
  const stops = named.filter((stop, index) => stop !== named[index - 1])
  if (stops.length > 1 && stops[0] === stops.at(-1)) stops.pop()
  if (stops.length <= MAX_STOPS) return stops.join(' → ')
  return `${stops.slice(0, 3).join(' → ')} +${stops.length - 3}`
}

function countdownLabel(start: string, days: number, today: string): string {
  const left = countDays(today, start)
  if (left > 1) return `In ${left} days`
  if (left === 1) return 'Tomorrow'
  return days === 1 ? 'Today' : `Day ${1 - left} of ${days}`
}

export function summarise(trip: Trip, counts: TripCounts, today: string): TripSummary {
  const phase = phaseOf(trip, today)
  const dates = span(trip)
  const days = dates ? countDays(dates.start, dates.end) + 1 : null
  return {
    trip,
    phase,
    days,
    when: trip.dateRangeLabel || (dates ? formatRange(dates.start, dates.end) : 'No dates yet'),
    month: dates ? formatMonth(dates.start) : '',
    route: routeLabel(trip.routeBreadcrumbs),
    countdown: dates && days && phase !== 'past' ? countdownLabel(dates.start, days, today) : null,
    counts,
  }
}

const PHASES: Record<TripFilter, TripPhase[]> = {
  all: ['now', 'upcoming', 'past', 'draft'],
  upcoming: ['now', 'upcoming'],
  past: ['past'],
  drafts: ['draft'],
}

/** The trips of a filter whose title, stops or dates contain the search. */
export function filterTrips<T extends TripSummary>(list: T[], filter: TripFilter, query: string): T[] {
  const text = query.trim().toLowerCase()
  return list.filter(
    ({ trip, phase, when, month }) =>
      PHASES[filter].includes(phase) &&
      [trip.title, ...trip.routeBreadcrumbs, when, month].some((part) => part.toLowerCase().includes(text)),
  )
}

/** Splits trips into the sections of the landing page, each in its own order. */
export function sections<T extends TripSummary>(list: T[]) {
  const start = ({ trip }: T) => trip.startDate ?? ''
  const end = (item: T) => item.trip.endDate ?? start(item)
  return {
    // Trips under way have started already, so the earliest start puts them on top.
    upcoming: filterTrips(list, 'upcoming', '').sort((a, b) => start(a).localeCompare(start(b))),
    drafts: filterTrips(list, 'drafts', '').sort((a, b) => b.trip.updatedAt - a.trip.updatedAt),
    past: filterTrips(list, 'past', '').sort((a, b) => end(b).localeCompare(end(a))),
  }
}

/** The two colors of a trip's cover: those of its first parts, filled up with ones picked by its id. */
export function coverColors(tripId: string, partColors: string[]): [string, string] {
  const pick = [...tripId].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % PART_COLORS.length
  const first = partColors[0] ?? PART_COLORS[pick]
  const spare = PART_COLORS[(pick + 1) % PART_COLORS.length]
  const second = partColors[1] ?? (spare === first ? PART_COLORS[(pick + 2) % PART_COLORS.length] : spare)
  return [first, second]
}
