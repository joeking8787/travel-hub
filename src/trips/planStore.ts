import type { EntityTable } from 'dexie'
import { linksFor, targetOf, UNASSIGNED } from '../attachments/target'
import { db } from '../db'
import { parseEntry, parsePlan, placeIn, slotOf, sortCards, type Slot } from '../planner/slots'
import { addDays, checkTripDates, countDays, datesBetween, formatRange } from './dates'
import type { Card, Day, Part, Stay, Trip, TripContents } from './model'
import { readTrip } from './tripStore'

const TABLES = {
  trips: db.trips, parts: db.parts, days: db.days, stays: db.stays, cards: db.cards,
  researchNotes: db.researchNotes, attachments: db.attachments,
}
interface Rows extends Omit<TripContents, 'trip'> {
  trips: Trip[]
}
type TableName = keyof typeof TABLES
type Row<T extends TableName> = Rows[T][number]

const PART_COLORS = ['#4338CA', '#0D9488', '#EA580C', '#7C3AED', '#0284C7', '#D97706']

/** A change that was not made, with a message for the person. */
export class PlanError extends Error {}

export interface Change {
  /** Puts back what the change touched, and leaves anything edited since then alone. */
  undo: () => Promise<void>
  /** How many cards went to the backlog because their day was removed. */
  backlogged: number
}

const table = (name: TableName) => TABLES[name] as unknown as EntityTable<{ id: string }, 'id'>

/** Writes rows and remembers how to reverse each write. */
class Writer {
  private reversals: (() => PromiseLike<unknown>)[] = []
  backlogged = 0

  async add<T extends TableName>(name: T, row: Row<T>) {
    await table(name).add(row)
    this.reversals.push(() => table(name).delete(row.id))
  }

  async update<T extends TableName>(name: T, row: Row<T>, fields: Partial<Row<T>>) {
    const before = Object.fromEntries(Object.keys(fields).map((key) => [key, row[key as keyof Row<T>]]))
    await table(name).update(row.id, fields)
    this.reversals.push(() => table(name).update(row.id, before))
  }

  async remove<T extends TableName>(name: T, row: Row<T>) {
    await table(name).delete(row.id)
    this.reversals.push(() => table(name).put(row))
  }

  async reverse() {
    for (const reversal of this.reversals.reverse()) await reversal()
  }
}

/** Points anything whose day, part, card or stay no longer exists somewhere that does. */
async function repair(tripId: string, writer: Writer) {
  const plan = (await readTrip(tripId))!
  const has = (rows: { id: string }[], id: string | null) => rows.some((row) => row.id === id)
  for (const day of plan.days) {
    if (day.partId && !has(plan.parts, day.partId)) await writer.update('days', day, { partId: null })
  }
  for (const card of plan.cards) {
    if (card.dayId && !has(plan.days, card.dayId)) {
      await writer.update('cards', card, { dayId: null, locationState: 'BACKLOG' })
      writer.backlogged++
    }
  }
  for (const note of plan.researchNotes) {
    if (note.partId && !has(plan.parts, note.partId)) await writer.update('researchNotes', note, { partId: null })
    if (note.linkedDayId && !has(plan.days, note.linkedDayId)) {
      await writer.update('researchNotes', note, { linkedDayId: null })
    }
  }
  const rows = { DAY: plan.days, CARD: plan.cards, STAY: plan.stays, RESEARCH: plan.researchNotes }
  for (const attachment of plan.attachments) {
    const target = targetOf(attachment)
    if (target.type !== 'UNASSIGNED' && !has(rows[target.type], target.id)) {
      await writer.update('attachments', attachment, linksFor(UNASSIGNED))
    }
  }
}

/** Makes one change to a trip, all or nothing. */
export async function change(tripId: string, work: (writer: Writer, plan: TripContents) => Promise<void>): Promise<Change> {
  const writer = new Writer()
  const inTransaction = (action: () => Promise<void>) =>
    db.transaction('rw', Object.values(TABLES), async () => {
      await action()
      await db.trips.update(tripId, { updatedAt: Date.now() })
    })
  await inTransaction(async () => {
    const plan = await readTrip(tripId)
    if (!plan) throw new Error(`No trip ${tripId}`)
    await work(writer, plan)
    await repair(tripId, writer)
  })
  return {
    backlogged: writer.backlogged,
    undo: () =>
      inTransaction(async () => {
        if (!(await db.trips.get(tripId))) return
        await writer.reverse()
        await repair(tripId, new Writer())
      }),
  }
}

/** Makes one change to the trip a row belongs to. */
export async function changeRow<T extends Exclude<TableName, 'trips'>>(
  name: T,
  id: string,
  work: (writer: Writer, plan: TripContents, row: Row<T>) => Promise<void>,
): Promise<Change> {
  const row = (await table(name).get(id)) as Row<T> | undefined
  if (!row) throw new Error(`No ${name} ${id}`)
  return change((row as { tripId: string }).tripId, async (writer, plan) => {
    const current = (plan[name] as Row<T>[]).find((candidate) => candidate.id === id)
    if (!current) throw new Error(`No ${name} ${id}`)
    await work(writer, plan, current)
  })
}

export const updateTrip = (tripId: string, fields: Pick<Trip, 'title'>) =>
  change(tripId, (writer, { trip }) => writer.update('trips', trip, fields))

interface Editable {
  parts: Pick<Part, 'title' | 'subtitle'>
  days: Pick<Day, 'routeLabel'>
  cards: Omit<Card, 'id' | 'tripId' | 'dayId' | 'locationState'>
  stays: Omit<Stay, 'id' | 'tripId'>
}

export const updateItem = <T extends keyof Editable>(name: T, id: string, fields: Partial<Editable[T]>) =>
  changeRow(name, id, async (writer, _plan, row) => {
    let next = fields as Partial<Row<T>>
    if (name === 'stays') next = stayDates(row as Stay, fields as Partial<Stay>) as Partial<Row<T>>
    await writer.update(name, row, next)
  })

/** Keeps check-out after check-in: a later check-in moves the whole stay. */
function stayDates(stay: Stay, fields: Partial<Stay>): Partial<Stay> {
  const { checkInDate, checkOutDate } = { ...stay, ...fields }
  if (checkOutDate > checkInDate) return fields
  if (fields.checkOutDate) throw new PlanError('Check-out must be after check-in.')
  return { ...fields, checkOutDate: addDays(checkInDate, countDays(stay.checkInDate, stay.checkOutDate)) }
}

const lastDate = (day: Day) => day.endDate ?? day.date

function bounds({ trip, days }: TripContents) {
  return {
    start: trip.startDate ?? days[0]?.date ?? null,
    end: trip.endDate ?? (days.length > 0 ? lastDate(days.at(-1)!) : null),
  }
}

async function setBounds(writer: Writer, trip: Trip, start: string, end: string) {
  const problem = checkTripDates(start, end)
  if (problem) throw new PlanError(problem)
  await writer.update('trips', trip, { startDate: start, endDate: end, dateRangeLabel: formatRange(start, end) })
}

const emptyDay = (tripId: string, date: string, order: number, partId: string | null): Day => ({
  id: crypto.randomUUID(), tripId, partId, date, endDate: null, routeLabel: '', order,
})

/** Moves the whole plan so it starts on `date`, or gives a trip without dates its first day. */
export const changeStart = (tripId: string, date: string) =>
  change(tripId, async (writer, plan) => {
    const { start, end } = bounds(plan)
    if (start === null || end === null) {
      await setBounds(writer, plan.trip, date, date)
      await writer.add('days', emptyDay(tripId, date, 0, null))
      return
    }
    const shift = countDays(start, date)
    await setBounds(writer, plan.trip, date, addDays(end, shift))
    for (const day of plan.days) {
      await writer.update('days', day, {
        date: addDays(day.date, shift),
        endDate: day.endDate && addDays(day.endDate, shift),
      })
    }
    for (const stay of plan.stays) {
      await writer.update('stays', stay, {
        checkInDate: addDays(stay.checkInDate, shift),
        checkOutDate: addDays(stay.checkOutDate, shift),
      })
    }
  })

/** Adds empty days up to `date`, or removes the days after it. */
export const changeEnd = (tripId: string, date: string) => change(tripId, (writer, plan) => setEnd(writer, plan, date))

async function setEnd(writer: Writer, plan: TripContents, date: string) {
  const { start, end } = bounds(plan)
  if (start === null || end === null) throw new PlanError('Add a start date first.')
  await setBounds(writer, plan.trip, start, date)
  const last = plan.days.at(-1)
  const nextDate = last ? addDays(lastDate(last), 1) : start
  for (const [index, newDate] of (nextDate <= date ? datesBetween(nextDate, date) : []).entries()) {
    await writer.add('days', emptyDay(plan.trip.id, newDate, (last?.order ?? -1) + 1 + index, last?.partId ?? null))
  }
  if (date >= end) return
  for (const day of plan.days) {
    if (day.date > date) await writer.remove('days', day)
    else if (day.endDate && day.endDate > date) await writer.update('days', day, { endDate: date })
  }
  // The night of the last day still counts.
  const lastCheckOut = addDays(date, 1)
  for (const stay of plan.stays) {
    if (stay.checkInDate > date) await writer.remove('stays', stay)
    else if (stay.checkOutDate > lastCheckOut) await writer.update('stays', stay, { checkOutDate: lastCheckOut })
  }
}

export const addDay = (tripId: string, where: 'START' | 'END') =>
  change(tripId, async (writer, plan) => {
    const { start, end } = bounds(plan)
    if (start === null || end === null) throw new PlanError('Add a start date first.')
    if (where === 'END') return setEnd(writer, plan, addDays(end, 1))
    const date = addDays(start, -1)
    await setBounds(writer, plan.trip, date, end)
    const first = plan.days[0]
    await writer.add('days', emptyDay(tripId, date, (first?.order ?? 0) - 1, first?.partId ?? null))
  })

/** Removes the first or last day. */
export const removeDay = (id: string) =>
  changeRow('days', id, async (writer, plan, day) => {
    const { trip, days, stays } = plan
    const index = days.indexOf(day)
    if (days.length === 1) throw new PlanError('A trip with dates needs at least one day.')
    if (index === days.length - 1) return setEnd(writer, plan, lastDate(days[index - 1]))
    if (index !== 0) throw new PlanError('Only the first or last day can be removed.')
    const start = days[1].date
    await setBounds(writer, trip, start, bounds(plan).end!)
    await writer.remove('days', day)
    for (const stay of stays) {
      if (stay.checkOutDate <= start) await writer.remove('stays', stay)
      else if (stay.checkInDate < start) await writer.update('stays', stay, { checkInDate: start })
    }
  })

/** Starts a part at a day. It takes the days up to the next part. */
export const addPart = (dayId: string) =>
  changeRow('days', dayId, async (writer, { trip, parts, days }, day) => {
    const index = days.indexOf(day)
    if (day.partId && days[index - 1]?.partId !== day.partId) {
      throw new PlanError('A part already starts on this day. Choose a later day.')
    }
    const next = days.slice(index).find((other) => other.partId !== day.partId)
    const before = parts.findIndex((part) => part.id === day.partId)
    const after = parts.findIndex((part) => part.id === next?.partId)
    const position = before >= 0 ? before + 1 : after >= 0 ? after : parts.length
    const part: Part = {
      id: crypto.randomUUID(),
      tripId: trip.id,
      order: position,
      title: `PART ${position + 1}`,
      subtitle: '',
      color: PART_COLORS[parts.length % PART_COLORS.length],
    }
    for (const [order, other] of parts.entries()) {
      await writer.update('parts', other, { order: order < position ? order : order + 1 })
    }
    await writer.add('parts', part)
    for (const other of days.slice(index, next ? days.indexOf(next) : undefined)) {
      await writer.update('days', other, { partId: part.id })
    }
  })

/** Removes a part. Its days join the part before it. */
export const removePart = (id: string) =>
  changeRow('parts', id, async (writer, { days }, part) => {
    let previous: string | null = null
    for (const day of days) {
      if (day.partId === id) await writer.update('days', day, { partId: previous })
      else previous = day.partId
    }
    await writer.remove('parts', part)
  })

const CATEGORY: Partial<Record<Slot, Card['category']>> = { TRANSIT: 'TRANSIT', ACTIONS: 'TODO' }

/** Puts a card after every other one. */
const nextOrder = (cards: Card[]) => Math.max(-1, ...cards.map((card) => card.order)) + 1

/**
 * A card made from what was typed, for the end of a slot. Without a day it goes to the backlog.
 * In `ANYTIME`, a time of day can be typed first, as in `Dinner: Sushi`.
 */
export function newCard({ trip, cards }: TripContents, dayId: string | null, slot: Slot, text: string): Card {
  const named = slot === 'ANYTIME' ? parsePlan(text) : { slot: null, category: null, ...parseEntry(text) }
  const { exactTime, title } = named
  return {
    id: crypto.randomUUID(),
    tripId: trip.id,
    locationState: dayId ? 'SCHEDULED' : 'BACKLOG',
    dayId,
    ...placeIn(named.slot ?? slot, exactTime),
    exactTime,
    category: named.category ?? CATEGORY[slot] ?? 'ACTIVITY',
    title,
    subtitleOrNotes: '',
    bookingStatus: 'NONE',
    isCompleted: false,
    order: nextOrder(cards),
  }
}

/** Adds what was typed into a slot, and says which slot it went to. */
export async function addCard(dayId: string, slot: Slot, text: string): Promise<Change & { slot: Slot; card: Card }> {
  let card: Card | undefined
  const result = await changeRow('days', dayId, (writer, plan) => {
    card = newCard(plan, dayId, slot, text)
    return writer.add('cards', card)
  })
  return { ...result, slot: slotOf(card!), card: card! }
}

/** Adds what was typed to the backlog. To-dos become day actions once they are given a day. */
export const addToBacklog = (tripId: string, text: string, fields: Partial<Pick<Card, 'category' | 'bookingStatus'>> = {}) =>
  change(tripId, (writer, plan) =>
    writer.add('cards', { ...newCard(plan, null, fields.category === 'TODO' ? 'ACTIONS' : 'ANYTIME', text), ...fields }),
  )

export const removeCard = (id: string) => changeRow('cards', id, (writer, _plan, card) => writer.remove('cards', card))

/** Adds an unnamed one-night stay and returns its id. */
export async function addStay(tripId: string, date: string): Promise<Change & { id: string }> {
  const id = crypto.randomUUID()
  const result = await change(tripId, (writer) =>
    writer.add('stays', {
      id, tripId, hotelName: '', roomDetails: '', checkInDate: date, checkOutDate: addDays(date, 1),
      breakfastIncluded: false, freeCancellationDeadline: null, notes: '',
    }),
  )
  return { ...result, id }
}

export const removeStay = (id: string) => changeRow('stays', id, (writer, _plan, stay) => writer.remove('stays', stay))

/** Removes a stay that was opened and closed without filling anything in. */
export const discardEmptyStay = (id: string) =>
  changeRow('stays', id, async (writer, { attachments }, stay) => {
    const used =
      stay.hotelName || stay.roomDetails || stay.notes || stay.breakfastIncluded || stay.freeCancellationDeadline ||
      attachments.some((item) => item.stayId === id)
    if (!used) await writer.remove('stays', stay)
  })

/**
 * Moves a card to a slot, and to another day if one is given. A time that belongs to a different slot is dropped.
 * Without a slot, the card keeps its own and its time. It goes before the card `beforeId`, or else last, which
 * only shows among cards without a time.
 */
export async function moveCard(
  id: string,
  slot: Slot | null,
  dayId?: string,
  beforeId: string | null = null,
): Promise<Change & { slot: Slot; droppedTime: string | null }> {
  let movedTo = slot
  let droppedTime: string | null = null
  const result = await changeRow('cards', id, async (writer, { days, cards }, card) => {
    if (dayId && !days.some((day) => day.id === dayId)) throw new Error(`No day ${dayId}`)
    let place = placeIn(slot ?? slotOf(card), card.exactTime)
    if (slot && slotOf(place) !== slot) {
      droppedTime = card.exactTime
      place = placeIn(slot, null)
    }
    movedTo = slotOf(place)
    await writer.update('cards', card, {
      ...place,
      ...(dayId && { dayId, locationState: 'SCHEDULED' }),
      exactTime: droppedTime ? null : card.exactTime,
      order: nextOrder(cards),
    })
    // The cards it goes before follow it to the end, in the order they were in.
    const following = sortCards(
      cards.filter((other) => other.id !== id && other.dayId === (dayId ?? card.dayId) && slotOf(other) === movedTo),
    )
    const index = following.findIndex((other) => other.id === beforeId)
    for (const [offset, other] of (index < 0 ? [] : following.slice(index)).entries()) {
      await writer.update('cards', other, { order: nextOrder(cards) + 1 + offset })
    }
  })
  return { ...result, slot: movedTo!, droppedTime }
}

/** Takes a card off its day. It keeps everything else. */
export const returnToBacklog = (id: string) =>
  changeRow('cards', id, (writer, { cards }, card) =>
    writer.update('cards', card, { dayId: null, locationState: 'BACKLOG', order: nextOrder(cards) }),
  )
