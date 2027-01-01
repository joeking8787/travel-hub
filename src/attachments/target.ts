import { formatDay } from '../trips/dates'
import type { Attachment, Card, Day, TripContents } from '../trips/model'

/** The item a screenshot belongs to. */
export type Target =
  /** With a section, it is one cell of the day in the Planner. */
  | { type: 'DAY'; id: string; section?: Card['sectionGroup'] }
  | { type: 'CARD' | 'STAY' | 'RESEARCH'; id: string }
  | { type: 'UNASSIGNED'; id: null }

export const UNASSIGNED: Target = { type: 'UNASSIGNED', id: null }

type Links = Pick<Attachment, 'targetType' | 'dayId' | 'cardId' | 'stayId' | 'researchNoteId' | 'section'>

/** Only the target's own link is set. A card's day is looked up through the card, which can move. */
export function linksFor(target: Target): Links {
  const { type, id } = target
  return {
    targetType: type,
    dayId: type === 'DAY' ? id : null,
    cardId: type === 'CARD' ? id : null,
    stayId: type === 'STAY' ? id : null,
    researchNoteId: type === 'RESEARCH' ? id : null,
    section: (target.type === 'DAY' && target.section) || null,
  }
}

export function targetOf(attachment: Links): Target {
  const { targetType: type } = attachment
  if (type === 'UNASSIGNED') return UNASSIGNED
  const id = { DAY: attachment.dayId, CARD: attachment.cardId, STAY: attachment.stayId, RESEARCH: attachment.researchNoteId }[type]
  if (id === null) return UNASSIGNED
  return type === 'DAY' && attachment.section ? { type, id, section: attachment.section } : { type, id }
}

/** Whether both are the same item, whichever cell of a day they name. */
export const sameTarget = (a: Target, b: Target) => a.type === b.type && a.id === b.id

/** `CARD:some-id` or `DAY/TRANSIT:some-id`, for `data-capture` attributes and option values. */
export const targetKey = (target: Target) =>
  `${target.type}${target.type === 'DAY' && target.section ? `/${target.section}` : ''}:${target.id ?? ''}`

export function parseTargetKey(key: string): Target {
  const split = key.indexOf(':')
  const [type, section] = key.slice(0, split).split('/') as [Target['type'], Card['sectionGroup'] | undefined]
  const id = key.slice(split + 1)
  if (type === 'UNASSIGNED') return UNASSIGNED
  return type === 'DAY' && section ? { type, id, section } : { type, id }
}

export const SECTION_LABEL: Record<Card['sectionGroup'], string> = {
  TRANSIT: 'Transit',
  PLANS_BOOKINGS: 'Plans & Bookings',
  ACTION_NOTES: 'Action / Notes',
}

/** `Thu 14 Jan • Harbour Market` */
export function describeTarget(target: Target, trip: Pick<TripContents, 'days' | 'cards' | 'stays' | 'researchNotes'>): string {
  const dayLabel = (id: string | null) => {
    const day = trip.days.find((d) => d.id === id)
    return day && formatDay(day.date)
  }
  switch (target.type) {
    case 'DAY':
      return `${dayLabel(target.id) ?? 'a day'}${target.section ? ` • ${SECTION_LABEL[target.section]}` : ''}`
    case 'CARD': {
      const card = trip.cards.find((c) => c.id === target.id)
      return card ? `${dayLabel(card.dayId) ?? 'Backlog'} • ${card.title}` : 'a card'
    }
    case 'STAY':
      return trip.stays.find((s) => s.id === target.id)?.hotelName || 'Unnamed stay'
    case 'RESEARCH':
      return trip.researchNotes.find((n) => n.id === target.id)?.title || 'Untitled note'
    case 'UNASSIGNED':
      return 'Unassigned'
  }
}

/** Today's day if the trip is under way, otherwise the first one. */
export const defaultDay = (days: Day[], today: string): Day | undefined =>
  days.find((day) => day.date <= today && today <= (day.endDate ?? day.date)) ?? days[0]
