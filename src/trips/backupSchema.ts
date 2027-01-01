import { isDate } from './dates'
import {
  BACKUP_KINDS, BOOKING_STATUSES, CATEGORIES, LOCATION_STATES, SECTION_GROUPS, TARGET_TYPES, TIME_SLOTS, isSupportedType,
  type Attachment, type Card, type Day, type Part, type ResearchNote, type Stay, type Trip,
} from './model'

/** Returns the value if it is valid and throws otherwise. Unknown object fields are dropped. */
export type Check<T> = (value: unknown) => T

/** A value that failed a check, with where it was: `['cards', 12, 'exactTime']`. */
export class FieldError extends TypeError {
  readonly problem: string
  readonly path: (string | number)[]
  /** The title, name or date of items on the path, by their place in it, so the user can find them. */
  readonly labels: Record<number, string>

  constructor(problem: string, path: (string | number)[] = [], labels: Record<number, string> = {}) {
    super(`${path.join('.')}: ${problem}`)
    this.problem = problem
    this.path = path
    this.labels = labels
  }

  /** The same error one level further out. */
  within(key: string | number, label?: string): FieldError {
    const labels = Object.fromEntries(Object.entries(this.labels).map(([at, text]) => [Number(at) + 1, text]))
    if (label) labels[0] = label
    return new FieldError(this.problem, [key, ...this.path], labels)
  }
}

/** Shows a value in an error message without letting a long one take over. */
export function shown(value: unknown): string {
  if (value === undefined) return 'nothing'
  const text = typeof value === 'string' ? `“${value}”` : JSON.stringify(value)
  return text.length > 60 ? `${text.slice(0, 57)}…` : text
}

/** A short name for a row, from whichever of these fields it has. */
export function labelOf(row: unknown): string | undefined {
  if (typeof row !== 'object' || row === null) return undefined
  const source = row as Record<string, unknown>
  const found = [source.title, source.hotelName, source.name, source.fileName, source.routeLabel, source.date].find((v) => typeof v === 'string' && v)
  return found === undefined ? undefined : String(found)
}

function where<T>(test: (value: unknown) => boolean): Check<T> {
  return (value) => {
    if (!test(value)) throw new FieldError(value === undefined ? 'is missing' : `has ${shown(value)}, which isn’t valid here`)
    return value as T
  }
}
const text = where<string>((v) => typeof v === 'string')
const id = where<string>((v) => typeof v === 'string' && v !== '')
const number = where<number>((v) => Number.isFinite(v))
const timestamp = where<number>((v) => typeof v === 'number' && !Number.isNaN(new Date(v).getTime()))
const flag = where<boolean>((v) => typeof v === 'boolean')
const date = where<string>((v) => typeof v === 'string' && isDate(v))
const time = where<string>((v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v))
const fileType = where<string>((v) => typeof v === 'string' && isSupportedType(v))
const oneOf = <T extends string>(options: readonly T[]) => where<T>((v) => options.includes(v as T))
const nullable = <T>(check: Check<T>): Check<T | null> => (value) => (value === null ? null : check(value))
/** For a field that older backups do not have. */
const added = <T>(check: Check<T>, before: T): Check<T> => (value) => (value === undefined ? before : check(value))
const list = <T>(check: Check<T>): Check<T[]> => (value) =>
  where<unknown[]>(Array.isArray)(value).map((item, index) => {
    try {
      return check(item)
    } catch (error) {
      throw error instanceof FieldError ? error.within(index, labelOf(item)) : error
    }
  })
const object = <T>(fields: { [K in keyof T]-?: Check<T[K]> }): Check<T> => (value) => {
  const source = where<Record<string, unknown>>((v) => typeof v === 'object' && v !== null)(value)
  return Object.fromEntries(
    Object.entries<Check<unknown>>(fields).map(([key, check]) => {
      try {
        return [key, check(source[key])]
      } catch (error) {
        throw error instanceof FieldError ? error.within(key) : error
      }
    }),
  ) as T
}

/** In a file, images are paths inside the zip instead of blobs. */
export type AttachmentEntry = Omit<Attachment, 'blob' | 'thumbnailBlob'> & { file: string; thumbnailFile: string | null }

export interface BackupJson {
  kind: (typeof BACKUP_KINDS)[number]
  exportedAt: number
  trip: Omit<Trip, 'lastBackup'>
  parts: Part[]
  days: Day[]
  stays: Stay[]
  cards: Card[]
  researchNotes: ResearchNote[]
  attachments: AttachmentEntry[]
}

/** Checks the contents of a version 1 `trip.json`. */
export const parseBackupJson = object<BackupJson>({
  kind: oneOf(BACKUP_KINDS),
  exportedAt: timestamp,
  trip: object<BackupJson['trip']>({
    id, title: text, dateRangeLabel: text, startDate: nullable(date), endDate: nullable(date),
    routeBreadcrumbs: list(text), updatedAt: timestamp,
  }),
  parts: list(object<Part>({ id, tripId: id, order: number, title: text, subtitle: text, color: text })),
  days: list(
    object<Day>({ id, tripId: id, partId: nullable(id), date, endDate: nullable(date), routeLabel: text, order: number }),
  ),
  stays: list(
    object<Stay>({
      id, tripId: id, hotelName: text, roomDetails: text, checkInDate: date, checkOutDate: date,
      breakfastIncluded: flag, freeCancellationDeadline: nullable(date), notes: text,
    }),
  ),
  cards: list(
    object<Card>({
      id, tripId: id, locationState: oneOf(LOCATION_STATES), dayId: nullable(id), sectionGroup: oneOf(SECTION_GROUPS),
      timeSlot: oneOf(TIME_SLOTS), exactTime: nullable(time), category: oneOf(CATEGORIES), title: text,
      subtitleOrNotes: text, bookingStatus: oneOf(BOOKING_STATUSES), isCompleted: flag, order: number,
    }),
  ),
  researchNotes: list(
    object<ResearchNote>({
      id, tripId: id, title: text, partId: nullable(id), linkedDayId: nullable(id), tags: list(text), content: text,
      promotions: added(list(object<ResearchNote['promotions'][number]>({ line: number, cardId: id })), []),
      isPinned: flag, updatedAt: timestamp, order: number,
    }),
  ),
  attachments: list(
    object<AttachmentEntry>({
      id, tripId: id, fileName: text, mimeType: fileType, caption: text, targetType: oneOf(TARGET_TYPES),
      dayId: nullable(id), cardId: nullable(id), stayId: nullable(id), researchNoteId: nullable(id),
      section: added(nullable(oneOf(SECTION_GROUPS)), null), createdAt: timestamp, file: id, thumbnailFile: nullable(id),
    }),
  ),
})

const ITEM_NAMES: Record<string, string> = {
  parts: 'Part', days: 'Day', stays: 'Stay', cards: 'Card', researchNotes: 'Research note', attachments: 'Screenshot',
  promotions: 'promotion', routeBreadcrumbs: 'route stop', tags: 'tag',
}

/** Says in plain words which item and field a check refused, such as `Card 13 (“Lunch”), “date” is missing`. */
export function describeFieldError({ path, labels, problem }: FieldError): string {
  const places: string[] = []
  for (let at = 0; at < path.length; at++) {
    const key = path[at]
    const next = path[at + 1]
    if (typeof key === 'string' && typeof next === 'number') {
      const label = labels[at + 1]
      places.push(`${ITEM_NAMES[key] ?? key} ${next + 1}${label ? ` (${shown(label)})` : ''}`)
      at++
    } else if (key === 'trip' && at < path.length - 1) {
      places.push('The trip')
    } else {
      places.push(typeof key === 'number' ? `item ${key + 1}` : `“${key}”`)
    }
  }
  const sentence = places.length ? `${places.join(', ')} ${problem}` : `The file ${problem}`
  return sentence[0].toUpperCase() + sentence.slice(1)
}
