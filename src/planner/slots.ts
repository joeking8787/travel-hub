import type { Card } from '../trips/model'

/** The sections of a day, in the order they are shown. */
export const SLOTS = [
  { id: 'TRANSIT', label: 'Transit & Logistics', hint: 'e.g. 08:05 Flight' },
  { id: 'ANYTIME', label: 'Anytime', hint: 'Add a plan' },
  { id: 'MORNING', label: 'Morning', hint: 'Add a plan' },
  { id: 'AFTERNOON', label: 'Afternoon', hint: 'e.g. 14:00 Museum' },
  { id: 'EVENING', label: 'Evening', hint: 'Add a plan' },
  { id: 'SUPPER_NIGHT', label: 'Supper / Night', hint: 'Add a plan' },
  { id: 'ACTIONS', label: 'Day Actions', hint: 'Add a to-do' },
] as const
export type Slot = (typeof SLOTS)[number]['id']

export const slotLabel = (slot: Slot) => SLOTS.find(({ id }) => id === slot)!.label

type Place = Pick<Card, 'sectionGroup' | 'timeSlot'>

export function slotOf({ sectionGroup, timeSlot }: Place): Slot {
  if (sectionGroup === 'TRANSIT') return 'TRANSIT'
  return sectionGroup === 'ACTION_NOTES' ? 'ACTIONS' : timeSlot
}

/** The time of day a `HH:MM` time falls in. */
export function timeSlotAt(time: string): Card['timeSlot'] {
  if (time < '05:00' || time >= '21:00') return 'SUPPER_NIGHT'
  if (time < '12:00') return 'MORNING'
  return time < '17:00' ? 'AFTERNOON' : 'EVENING'
}

/** Where a card goes when it is put in a slot. Its time, if it has one, decides between the times of day. */
export function placeIn(slot: Slot, time: string | null): Place {
  if (slot === 'TRANSIT' || slot === 'ACTIONS') {
    return {
      sectionGroup: slot === 'TRANSIT' ? 'TRANSIT' : 'ACTION_NOTES',
      timeSlot: time ? timeSlotAt(time) : 'ANYTIME',
    }
  }
  const early = slot === 'MORNING' && time !== null && time < '05:00'
  return { sectionGroup: 'PLANS_BOOKINGS', timeSlot: time && !early ? timeSlotAt(time) : slot }
}

/** Splits `14:00 Museum` or `2pm Museum` into a time and a title. */
export function parseEntry(text: string): { exactTime: string | null; title: string } {
  const trimmed = text.trim()
  const match = /^(\d{1,2})(?::([0-5]\d))?\s?(am|pm)?\s+(\S.*)$/is.exec(trimmed)
  const plain = { exactTime: null, title: trimmed }
  if (!match) return plain
  const [, hourText, minute, half, title] = match
  let hour = Number(hourText)
  if (half) {
    if (hour < 1 || hour > 12) return plain
    hour = (hour % 12) + (half.toLowerCase() === 'pm' ? 12 : 0)
  } else if (!minute || hour > 23) return plain
  return { exactTime: `${String(hour).padStart(2, '0')}:${minute ?? '00'}`, title }
}

const PREFIXES = new Map<string, { slot: Slot; category?: Card['category'] }>(Object.entries({
  breakfast: { slot: 'MORNING', category: 'FOOD' },
  morning: { slot: 'MORNING' },
  lunch: { slot: 'AFTERNOON', category: 'FOOD' },
  afternoon: { slot: 'AFTERNOON' },
  evening: { slot: 'EVENING' },
  dinner: { slot: 'EVENING', category: 'FOOD' },
  supper: { slot: 'SUPPER_NIGHT', category: 'FOOD' },
  night: { slot: 'SUPPER_NIGHT' },
}))

/** Reads `Dinner: 18:30 Sushi` as well as what `parseEntry` does. The time of day is `null` if none was named. */
export function parsePlan(text: string) {
  const match = /^(\w+)\s*:\s*(\S.*)$/s.exec(text.trim())
  const named = match && PREFIXES.get(match[1].toLowerCase())
  return { slot: named?.slot ?? null, category: named?.category ?? null, ...parseEntry(named ? match[2] : text) }
}

/** The slot a card takes when it is put in one of the three groups, keeping its time of day if it can. */
export function slotInSection(section: Card['sectionGroup'], card: Pick<Card, 'sectionGroup' | 'timeSlot' | 'exactTime'>): Slot {
  if (section === 'TRANSIT') return 'TRANSIT'
  if (section === 'ACTION_NOTES') return 'ACTIONS'
  return card.sectionGroup === section ? card.timeSlot : slotOf(placeIn('ANYTIME', card.exactTime))
}

/** Timed cards first, in time order, then the rest in their own order. For the cards of one slot. */
export function sortCards<T extends Place & Pick<Card, 'exactTime' | 'order'>>(cards: T[]): T[] {
  /** Minutes into the day, with 01:00 in the night slot coming after 23:00. */
  const minutes = (card: T) => {
    if (!card.exactTime) return Infinity
    const [hour, minute] = card.exactTime.split(':').map(Number)
    return (slotOf(card) === 'SUPPER_NIGHT' && hour < 5 ? hour + 24 : hour) * 60 + minute
  }
  return [...cards].sort((a, b) => {
    const [first, second] = [minutes(a), minutes(b)]
    return first === second ? a.order - b.order : first - second
  })
}

/** Every card of one day, section by section. */
export const inDayOrder = <T extends Place & Pick<Card, 'exactTime' | 'order'>>(cards: T[]): T[] =>
  SLOTS.flatMap(({ id }) => sortCards(cards.filter((card) => slotOf(card) === id)))
