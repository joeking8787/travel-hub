import { timeSlotAt } from '../planner/slots'
import { FieldError, labelOf, shown, type BackupJson } from './backupSchema'
import { addDays, isDate } from './dates'
import {
  BOOKING_STATUSES, CATEGORIES, LOCATION_STATES, PART_COLORS, SECTION_GROUPS, TIME_SLOTS,
  type Card, type Day, type Part, type ResearchNote, type Stay,
} from './model'

/*
 * Reads a trip file written by hand or by an AI tool, which gets the details of the format wrong in small ways.
 * Anything that can be read with confidence is read, anything optional that is missing or unclear gets a safe
 * default, and only what the trip can't do without (a day's date, a stay's dates) is refused, naming the item.
 * A text backup made by the app passes through unchanged.
 */

type Row = Record<string, unknown>
const isRow = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether parsed JSON is shaped like a trip at all: a `trip` object and a list of days or cards. */
export function looksLikeTrip(raw: unknown): raw is Row {
  return isRow(raw) && isRow(raw.trip) && (Array.isArray(raw.days) || Array.isArray(raw.cards))
}

// --- Single values ---

const text = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : typeof value === 'number' || typeof value === 'boolean' ? String(value) : fallback

/** An id as written, or a new one if there is none. */
const id = (value: unknown): string => text(value) || crypto.randomUUID()

const optionalId = (value: unknown): string | null => text(value) || null

function number(value: unknown, fallback: number): number {
  const found = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof found === 'number' && Number.isFinite(found) ? found : fallback
}

function flag(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  const word = text(value).trim().toLowerCase()
  if (['true', 'yes', 'y', '1'].includes(word)) return true
  if (['false', 'no', 'n', '0'].includes(word)) return false
  return fallback
}

/** Epoch milliseconds from a number or a date string such as `2027-01-01T12:00:00Z`. */
function timestamp(value: unknown, fallback: number): number {
  const time = typeof value === 'string' ? Date.parse(value) : typeof value === 'number' ? value : NaN
  return Number.isFinite(time) && !Number.isNaN(new Date(time).getTime()) ? time : fallback
}

/** `YYYY-MM-DD`, also taken from the start of a full date and time. `undefined` if it can't be read. */
function readDate(value: unknown): string | undefined {
  const found = text(value).trim().slice(0, 10)
  return isDate(found) ? found : undefined
}

function requiredDate(value: unknown): string {
  const found = readDate(value)
  if (found) return found
  throw new FieldError(
    value === undefined || value === null || value === ''
      ? 'is missing, and it’s needed'
      : `has ${shown(value)}, which isn’t a real date. Write dates as YYYY-MM-DD, such as 2027-01-15`,
  )
}

/** For an optional date, anything unreadable counts as none. */
const optionalDate = (value: unknown): string | null => readDate(value) ?? null

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

function words(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => text(item))
  return text(value).split(/\s*(?:→|>|,)\s*/).map((item) => item.trim()).filter(Boolean)
}

/** Upper case with `_` between words, so `Supper night` and `supper-night` both read as `SUPPER_NIGHT`. */
const enumWord = (value: unknown) => text(value).trim().toUpperCase().replace(/[\s-]+/g, '_')

function choice<T extends string>(options: readonly T[], aliases: Record<string, T> = {}) {
  return (value: unknown, fallback: T): T => {
    const word = enumWord(value)
    if (options.includes(word as T)) return word as T
    return aliases[word] ?? fallback
  }
}
const locationState = choice(LOCATION_STATES)
const sectionGroup = choice(SECTION_GROUPS, {
  PLANS: 'PLANS_BOOKINGS', BOOKINGS: 'PLANS_BOOKINGS', PLAN: 'PLANS_BOOKINGS', BOOKING: 'PLANS_BOOKINGS',
  NOTES: 'ACTION_NOTES', ACTIONS: 'ACTION_NOTES', ACTION: 'ACTION_NOTES', TODO: 'ACTION_NOTES',
})
const timeSlot = choice(TIME_SLOTS, {
  ANY: 'ANYTIME', ANY_TIME: 'ANYTIME', ALL_DAY: 'ANYTIME', NIGHT: 'SUPPER_NIGHT', SUPPER: 'SUPPER_NIGHT', LATE: 'SUPPER_NIGHT',
})
const category = choice(CATEGORIES, {
  TRANSPORT: 'TRANSIT', TRAVEL: 'TRANSIT', DINING: 'FOOD', MEAL: 'FOOD', LODGING: 'LODGING_LOGISTIC',
  HOTEL: 'LODGING_LOGISTIC', LOGISTICS: 'LODGING_LOGISTIC', LOGISTIC: 'LODGING_LOGISTIC', TO_DO: 'TODO', TASK: 'TODO',
})
const bookingStatus = choice(BOOKING_STATUSES, {
  UNBOOKED: 'NOT_BOOKED', TO_BOOK: 'NOT_BOOKED', CONFIRMED: 'BOOKED', PAY_AT_VENUE: 'BUY_AT_VENUE', PREORDERED: 'PRE_ORDERED',
})

// --- Times ---

const TIME = /(\d{1,2})(?:\s*[:.h]\s*([0-5]\d))?\s*([ap])\.?\s?m\b\.?|(\d{1,2})\s*[:.h]\s*([0-5]\d)/gi

/** Every clock time in a piece of text, as 24-hour `HH:MM`, in the order they appear. */
export function timesIn(value: string): string[] {
  const found: string[] = []
  for (const match of value.matchAll(TIME)) {
    const [, halfHour, halfMinute, half, plainHour, plainMinute] = match
    let hour = Number(halfHour ?? plainHour)
    const minute = halfMinute ?? plainMinute ?? '00'
    if (half) {
      if (hour < 1 || hour > 12) continue
      hour = (hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0)
    } else if (hour > 23) continue
    found.push(`${String(hour).padStart(2, '0')}:${minute}`)
  }
  return found
}

/**
 * A card's start time from whatever was written: `9:30`, `09:30`, `9.30am`, `2pm` or a range such as
 * `13:50 → 19:05`. What the start time alone doesn't say (the end of a range, or text with no time in it)
 * is kept for the card's notes, so nothing written is lost.
 */
export function readCardTime(value: unknown): { exactTime: string | null; leftOver: string } {
  const written = text(value).trim()
  const [first, ...more] = timesIn(written)
  const plain = first !== undefined && more.length === 0 && written.replace(TIME, '').trim() === ''
  return { exactTime: first ?? null, leftOver: plain ? '' : written }
}

/** Notes with the left-over time text in front, unless the notes already say it. */
function withTimeNote(notes: string, leftOver: string): string {
  if (!leftOver || notes.includes(leftOver)) return notes
  const ends = timesIn(leftOver).slice(1)
  if (ends.length && ends.every((time) => timesIn(notes).includes(time))) return notes
  return notes ? `${leftOver} · ${notes}` : leftOver
}

// --- Rows ---

/** Reads each item of a list, naming the item if one is refused. */
function rows<T>(raw: Row, key: string, read: (row: Row, index: number) => T): T[] {
  return list(raw[key]).map((item, index) => {
    try {
      return read(isRow(item) ? item : {}, index)
    } catch (error) {
      throw error instanceof FieldError ? error.within(index, labelOf(item)).within(key) : error
    }
  })
}

/** Runs a field's reader, naming the field if it refuses the value. */
function field<T>(name: string, read: () => T): T {
  try {
    return read()
  } catch (error) {
    throw error instanceof FieldError ? error.within(name) : error
  }
}

/** Reads a hand-written or AI-made trip file. Call it only on JSON for which `looksLikeTrip` is true. */
export function parseLooseTrip(raw: Row, now = Date.now()): BackupJson {
  const sourceTrip = raw.trip as Row
  const tripId = id(sourceTrip.id)

  const days = rows(raw, 'days', (row, index): Day => ({
    id: id(row.id),
    tripId,
    partId: optionalId(row.partId),
    date: field('date', () => requiredDate(row.date)),
    endDate: optionalDate(row.endDate),
    routeLabel: text(row.routeLabel ?? row.title ?? row.label),
    order: number(row.order, index),
  }))
  const dayIds = new Set(days.map((day) => day.id))
  const dayOnDate = new Map(days.map((day) => [day.date, day.id]))
  /** A card may name its day by id or by date. */
  const dayFor = (value: unknown) => {
    const named = optionalId(value)
    if (named === null) return null
    return dayIds.has(named) ? named : (dayOnDate.get(readDate(named) ?? '') ?? named)
  }

  const cards = rows(raw, 'cards', (row, index): Card => {
    const { exactTime, leftOver } = readCardTime(row.exactTime ?? row.time)
    const dayId = dayFor(row.dayId ?? row.date)
    return {
      id: id(row.id),
      tripId,
      locationState: locationState(row.locationState, dayId ? 'SCHEDULED' : 'BACKLOG'),
      dayId,
      sectionGroup: sectionGroup(row.sectionGroup, 'PLANS_BOOKINGS'),
      timeSlot: timeSlot(row.timeSlot, exactTime ? timeSlotAt(exactTime) : 'ANYTIME'),
      exactTime,
      category: category(row.category, 'ACTIVITY'),
      title: text(row.title ?? row.name),
      subtitleOrNotes: withTimeNote(text(row.subtitleOrNotes ?? row.notes), leftOver),
      bookingStatus: bookingStatus(row.bookingStatus, 'NONE'),
      isCompleted: flag(row.isCompleted),
      order: number(row.order, index),
    }
  })

  const parts = rows(raw, 'parts', (row, index): Part => ({
    id: id(row.id),
    tripId,
    order: number(row.order, index),
    title: text(row.title ?? row.name),
    subtitle: text(row.subtitle),
    color: text(row.color).trim() || PART_COLORS[index % PART_COLORS.length],
  }))

  const stays = rows(raw, 'stays', (row): Stay => {
    const checkInDate = field('checkInDate', () => requiredDate(row.checkInDate))
    return {
      id: id(row.id),
      tripId,
      hotelName: text(row.hotelName ?? row.name ?? row.title),
      roomDetails: text(row.roomDetails),
      checkInDate,
      // One night, if the end was left out.
      checkOutDate: row.checkOutDate === undefined ? addDays(checkInDate, 1) : field('checkOutDate', () => requiredDate(row.checkOutDate)),
      breakfastIncluded: flag(row.breakfastIncluded),
      freeCancellationDeadline: optionalDate(row.freeCancellationDeadline),
      notes: text(row.notes),
    }
  })

  const researchNotes = rows(raw, 'researchNotes', (row, index): ResearchNote => ({
    id: id(row.id),
    tripId,
    title: text(row.title),
    partId: optionalId(row.partId),
    linkedDayId: optionalId(row.linkedDayId),
    tags: words(row.tags),
    content: text(row.content),
    promotions: list(row.promotions).flatMap((item) =>
      isRow(item) && Number.isInteger(item.line) && optionalId(item.cardId)
        ? [{ line: item.line as number, cardId: optionalId(item.cardId)! }]
        : [],
    ),
    isPinned: flag(row.isPinned),
    updatedAt: timestamp(row.updatedAt, now),
    order: number(row.order, index),
  }))

  const dates = days.flatMap((day) => [day.date, day.endDate ?? day.date]).sort()
  // An explicit `null` is kept: only a missing date is worked out from the days.
  const tripDate = (value: unknown, fallback: string | undefined) =>
    value === undefined ? (fallback ?? null) : optionalDate(value)

  return {
    kind: 'TEXT',
    exportedAt: timestamp(raw.exportedAt, now),
    trip: {
      id: tripId,
      title: text(sourceTrip.title ?? sourceTrip.name).trim() ? text(sourceTrip.title ?? sourceTrip.name) : 'Imported trip',
      dateRangeLabel: text(sourceTrip.dateRangeLabel),
      startDate: tripDate(sourceTrip.startDate, dates[0]),
      endDate: tripDate(sourceTrip.endDate, dates.at(-1)),
      routeBreadcrumbs: words(sourceTrip.routeBreadcrumbs),
      updatedAt: timestamp(sourceTrip.updatedAt, now),
    },
    parts,
    days,
    stays,
    cards,
    researchNotes,
    // A text file can't hold screenshots.
    attachments: [],
  }
}
