import { formatDay } from '../trips/dates'
import type { Attachment, Day, TripContents } from '../trips/model'

/** The item a screenshot belongs to. */
export type Target =
  | { type: 'DAY' | 'CARD' | 'STAY' | 'RESEARCH'; id: string }
  | { type: 'UNASSIGNED'; id: null }

export const UNASSIGNED: Target = { type: 'UNASSIGNED', id: null }

type Links = Pick<Attachment, 'targetType' | 'dayId' | 'cardId' | 'stayId' | 'researchNoteId'>

/** Only the target's own link is set. A card's day is looked up through the card, which can move. */
export function linksFor({ type, id }: Target): Links {
  return {
    targetType: type,
    dayId: type === 'DAY' ? id : null,
    cardId: type === 'CARD' ? id : null,
    stayId: type === 'STAY' ? id : null,
    researchNoteId: type === 'RESEARCH' ? id : null,
  }
}

export function targetOf(attachment: Links): Target {
  const { targetType: type } = attachment
  if (type === 'UNASSIGNED') return UNASSIGNED
  const id = { DAY: attachment.dayId, CARD: attachment.cardId, STAY: attachment.stayId, RESEARCH: attachment.researchNoteId }[type]
  return id === null ? UNASSIGNED : { type, id }
}

export const sameTarget = (a: Target, b: Target) => a.type === b.type && a.id === b.id

/** `CARD:some-id`, for `data-capture` attributes and option values. */
export const targetKey = (target: Target) => `${target.type}:${target.id ?? ''}`

export function parseTargetKey(key: string): Target {
  const split = key.indexOf(':')
  const type = key.slice(0, split) as Target['type']
  return type === 'UNASSIGNED' ? UNASSIGNED : { type, id: key.slice(split + 1) }
}

/** `Thu 14 Jan • Harbour Market` */
export function describeTarget(target: Target, trip: Pick<TripContents, 'days' | 'cards' | 'stays' | 'researchNotes'>): string {
  const dayLabel = (id: string | null) => {
    const day = trip.days.find((d) => d.id === id)
    return day && formatDay(day.date)
  }
  switch (target.type) {
    case 'DAY':
      return dayLabel(target.id) ?? 'a day'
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
