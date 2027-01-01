import { inDayOrder, slotOf } from '../planner/slots'
import { addDays, countDays, datesBetween, mondayOf } from '../trips/dates'
import type { Card, Day, Stay, TripContents } from '../trips/model'

const lastDate = (day: Day) => day.endDate ?? day.date

/** The dates of each week, Monday first, from the first day of a trip to its last. */
export function weeksOf(days: Day[]): string[][] {
  if (days.length === 0) return []
  const first = mondayOf(days.map((day) => day.date).sort()[0])
  const last = days.map(lastDate).sort().at(-1)!
  const count = Math.floor(countDays(first, last) / 7) + 1
  return Array.from({ length: count }, (_, week) => {
    const monday = addDays(first, week * 7)
    return datesBetween(monday, addDays(monday, 6))
  })
}

export const dayOn = (days: Day[], date: string) => days.find((day) => day.date <= date && date <= lastDate(day))

export interface Ribbon {
  stay: Stay
  /** The first and last night within the week, counted from Monday as 0. */
  from: number
  to: number
  /** The row it is drawn in, so that overlapping stays do not cover each other. */
  lane: number
  /** Goes up by one per stay, by check-in date. */
  color: number
  starts: boolean
  ends: boolean
}

/** The part of each stay that falls in one week. */
export function ribbonsIn(week: string[], stays: Stay[]): Ribbon[] {
  const lanes: number[] = [] // the last night taken in each row
  return stays
    .toSorted((a, b) => a.checkInDate.localeCompare(b.checkInDate))
    .flatMap((stay, color) => {
      const first = countDays(week[0], stay.checkInDate)
      const last = countDays(week[0], stay.checkOutDate) - 1
      const [from, to] = [Math.max(first, 0), Math.min(last, 6)]
      if (last < first || from > to) return []
      const free = lanes.findIndex((taken) => taken < from)
      const lane = free < 0 ? lanes.length : free
      lanes[lane] = to
      return [{ stay, from, to, lane, color, starts: first >= 0, ends: last <= 6 }]
    })
}

const MAX_SHOWN = 4

/** The few cards that sum up a day, in the order of the day, and how many others there are. */
export function keyCards(cards: Card[]): { shown: Card[]; more: number } {
  const open = inDayOrder(cards).filter((card) => slotOf(card) !== 'ACTIONS' || !card.isCompleted)
  const rank = (card: Card) => {
    if (slotOf(card) === 'ACTIONS') return 2
    return slotOf(card) === 'TRANSIT' || card.exactTime || card.bookingStatus !== 'NONE' ? 0 : 1
  }
  const kept = new Set(open.toSorted((a, b) => rank(a) - rank(b)).slice(0, MAX_SHOWN))
  return { shown: open.filter((card) => kept.has(card)), more: open.length - kept.size }
}

export const needsBooking = (card: Card) => card.bookingStatus === 'NOT_BOOKED' && !card.isCompleted

/** What is left to book, in trip order with the Backlog last, and the cancellation deadlines still to come. */
export function readiness({ days, cards, stays }: Pick<TripContents, 'days' | 'cards' | 'stays'>, today: string) {
  const left = cards.filter(needsBooking)
  return {
    notBooked: [
      ...days.flatMap((day) => inDayOrder(left.filter((card) => card.dayId === day.id)).map((card) => ({ card, day }))),
      ...left.filter((card) => !card.dayId).map((card) => ({ card, day: undefined })),
    ],
    deadlines: stays
      .filter((stay) => stay.freeCancellationDeadline && stay.freeCancellationDeadline >= today)
      .toSorted((a, b) => a.freeCancellationDeadline!.localeCompare(b.freeCancellationDeadline!)),
  }
}
