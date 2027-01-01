import { db } from '../db'
import { notAnEdit } from '../sync/edits'
import { checkTripDates, datesBetween, formatRange } from './dates'
import type { Trip, TripContents } from './model'

const CHILD_TABLES = [db.parts, db.days, db.stays, db.cards, db.researchNotes, db.attachments]
const TRIP_TABLES = [db.trips, ...CHILD_TABLES]

export function readTrip(id: string): Promise<TripContents | undefined> {
  return db.transaction('r', TRIP_TABLES, async () => {
    const trip = await db.trips.get(id)
    if (!trip) return undefined
    const mine = { tripId: id }
    return {
      trip,
      parts: await db.parts.where(mine).sortBy('order'),
      days: await db.days.where(mine).sortBy('order'),
      stays: await db.stays.where(mine).sortBy('checkInDate'),
      cards: await db.cards.where(mine).sortBy('order'),
      researchNotes: await db.researchNotes.where(mine).sortBy('order'),
      attachments: await db.attachments.where(mine).sortBy('createdAt'),
    }
  })
}

export function readAllTrips(): Promise<TripContents[]> {
  return db.transaction('r', TRIP_TABLES, async () => {
    const ids = await db.trips.toCollection().primaryKeys()
    return (await Promise.all(ids.map(readTrip))).filter((contents) => contents !== undefined)
  })
}

/** Adds every row or none. Fails rather than overwrite anything already stored. */
export async function addTrip(contents: TripContents): Promise<void> {
  await db.transaction('rw', TRIP_TABLES, async () => {
    await db.trips.add(contents.trip)
    await db.parts.bulkAdd(contents.parts)
    await db.days.bulkAdd(contents.days)
    await db.stays.bulkAdd(contents.stays)
    await db.cards.bulkAdd(contents.cards)
    await db.researchNotes.bulkAdd(contents.researchNotes)
    await db.attachments.bulkAdd(contents.attachments)
  })
}

async function removeRows(id: string) {
  await db.trips.delete(id)
  for (const table of CHILD_TABLES) await table.where({ tripId: id }).delete()
}

/** Swaps a stored trip for new contents. If anything fails, the stored trip is left as it was. */
export async function replaceTrip(contents: TripContents): Promise<void> {
  await db.transaction('rw', TRIP_TABLES, async () => {
    await removeRows(contents.trip.id)
    await addTrip(contents)
  })
}

/**
 * Swaps every stored trip for these. If anything fails, all stored trips are left as they were.
 * `check` runs once nothing else can change them, and may throw to call the swap off.
 */
export async function replaceAllTrips(trips: TripContents[], check: () => void): Promise<void> {
  await db.transaction('rw', TRIP_TABLES, async () => {
    notAnEdit()
    await db.trips.count() // waits for changes already on their way
    check()
    for (const table of TRIP_TABLES) await table.clear()
    for (const contents of trips) await addTrip(contents)
  })
}

/** Deletes a trip and returns what was deleted, for `restoreTrip`. */
export function deleteTrip(id: string): Promise<TripContents | undefined> {
  return db.transaction('rw', TRIP_TABLES, async () => {
    const contents = await readTrip(id)
    await removeRows(id)
    return contents
  })
}

/** Puts a deleted trip back, unless it is already there again. */
export async function restoreTrip(contents: TripContents): Promise<void> {
  await db.transaction('rw', TRIP_TABLES, async () => {
    if (!(await db.trips.get(contents.trip.id))) await addTrip(contents)
  })
}

/**
 * Creates a trip with one empty day per date, and a to-do in the backlog for each title in `backlog`.
 * Returns its id. Dates must pass `checkTripDates`.
 */
export async function createTrip(input: {
  title: string
  startDate: string | null
  endDate: string | null
  backlog?: readonly string[]
}): Promise<string> {
  const { title, startDate, endDate, backlog = [] } = input
  const problem = checkTripDates(startDate, endDate)
  if (problem) throw new Error(problem)
  const tripId = crypto.randomUUID()
  const hasDates = startDate !== null && endDate !== null
  await addTrip({
    trip: {
      id: tripId,
      title,
      dateRangeLabel: hasDates ? formatRange(startDate, endDate) : '',
      startDate,
      endDate,
      routeBreadcrumbs: [],
      updatedAt: Date.now(),
      lastBackup: null,
    },
    parts: [],
    days: (hasDates ? datesBetween(startDate, endDate) : []).map((date, order) => ({
      id: crypto.randomUUID(),
      tripId,
      partId: null,
      date,
      endDate: null,
      routeLabel: '',
      order,
    })),
    stays: [],
    cards: backlog.map((todo, order) => ({
      id: crypto.randomUUID(),
      tripId,
      locationState: 'BACKLOG',
      dayId: null,
      sectionGroup: 'ACTION_NOTES',
      timeSlot: 'ANYTIME',
      exactTime: null,
      category: 'TODO',
      title: todo,
      subtitleOrNotes: '',
      bookingStatus: 'NONE',
      isCompleted: false,
      order,
    })),
    researchNotes: [],
    attachments: [],
  })
  return tripId
}

/** Makes a trip the one every page shows. */
export async function openTrip(id: string): Promise<void> {
  await db.settings.put({ key: 'openTripId', value: id })
}

/** The trip every page shows, or `null` if none is open. */
export async function getOpenTrip(): Promise<Trip | null> {
  const setting = await db.settings.get('openTripId')
  return (setting?.key === 'openTripId' && (await db.trips.get(setting.value))) || null
}
