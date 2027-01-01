import { isDate } from './dates'
import {
  BACKUP_KINDS, BOOKING_STATUSES, CATEGORIES, LOCATION_STATES, SECTION_GROUPS, TARGET_TYPES, TIME_SLOTS, isSupportedType,
  type Attachment, type Card, type Day, type Part, type ResearchNote, type Stay, type Trip,
} from './model'

/** Returns the value if it is valid and throws otherwise. Unknown object fields are dropped. */
type Check<T> = (value: unknown) => T

function where<T>(test: (value: unknown) => boolean): Check<T> {
  return (value) => {
    if (!test(value)) throw new TypeError(`Unexpected value: ${JSON.stringify(value)?.slice(0, 80)}`)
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
const list = <T>(check: Check<T>): Check<T[]> => (value) => where<unknown[]>(Array.isArray)(value).map(check)
const object = <T>(fields: { [K in keyof T]-?: Check<T[K]> }): Check<T> => (value) => {
  const source = where<Record<string, unknown>>((v) => typeof v === 'object' && v !== null)(value)
  return Object.fromEntries(
    Object.entries<Check<unknown>>(fields).map(([key, check]) => [key, check(source[key])]),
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
