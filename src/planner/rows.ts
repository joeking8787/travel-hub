import { formatDay } from '../trips/dates'
import type { Card, Day, Part, Stay, TripContents } from '../trips/model'
import { coversDay } from '../trips/stays'
import { STATUS } from './labels'

export interface Filter {
  query: string
  partId: string | null
  actionsOnly: boolean
}
export const NO_FILTER: Filter = { query: '', partId: null, actionsOnly: false }

/** Something to act on: anything under Action / Notes, and whatever still has to be booked. */
export const isAction = (card: Card) => card.sectionGroup === 'ACTION_NOTES' || card.bookingStatus === 'NOT_BOOKED'

/** What is booked, left to do and done on the days of the trip. */
export function countCards(cards: Card[]) {
  const planned = cards.filter((card) => card.dayId)
  return {
    booked: planned.filter((card) => card.bookingStatus === 'BOOKED' || card.bookingStatus === 'PRE_ORDERED').length,
    todo: planned.filter((card) => isAction(card) && !card.isCompleted).length,
    done: planned.filter((card) => card.isCompleted).length,
  }
}

export interface Row {
  day: Day
  stays: Stay[]
  cards: Card[]
}

/** Whether every word of the search is somewhere in the texts. */
function has(query: string, ...texts: (string | null)[]) {
  const text = texts.join(' ').toLowerCase()
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

const cardHas = (query: string, card: Card) =>
  has(query, card.exactTime, card.title, card.subtitleOrNotes, card.bookingStatus === 'NONE' ? '' : STATUS[card.bookingStatus].label)

/** Whether a card would be shown because of itself, rather than because its day or stay was searched for. */
export const showsCard = (filter: Filter, card: Card) =>
  (!filter.actionsOnly || isAction(card)) && cardHas(filter.query.trim(), card)

/** The days to show, each with its stays and the cards to show on it. */
export function rowsFor({ days, stays, cards }: Pick<TripContents, 'days' | 'stays' | 'cards'>, filter: Filter): Row[] {
  const query = filter.query.trim()
  return days.flatMap((day) => {
    if (filter.partId && day.partId !== filter.partId) return []
    const row = {
      day,
      stays: stays.filter((stay) => coversDay(stay, day)),
      cards: cards.filter((card) => card.dayId === day.id && (!filter.actionsOnly || isAction(card))),
    }
    const wholeDay =
      has(query, formatDay(day.date), day.routeLabel) ||
      row.stays.some((stay) => has(query, stay.hotelName, stay.roomDetails, stay.notes))
    if (!wholeDay) row.cards = row.cards.filter((card) => cardHas(query, card))
    return row.cards.length > 0 || (wholeDay && !filter.actionsOnly) ? [row] : []
  })
}

/** Neighbouring days of the same part, together. */
export function groupRows(rows: Row[], parts: Part[]): { part: Part | undefined; rows: Row[] }[] {
  const groups: { part: Part | undefined; rows: Row[] }[] = []
  for (const row of rows) {
    const part = parts.find(({ id }) => id === row.day.partId)
    const last = groups.at(-1)
    if (last && last.part === part) last.rows.push(row)
    else groups.push({ part, rows: [row] })
  }
  return groups
}
