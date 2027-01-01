/** Data model from SPEC.md §PART 2. Dates are `YYYY-MM-DD`; timestamps are epoch milliseconds. */

export const LOCATION_STATES = ['SCHEDULED', 'BACKLOG'] as const
export const SECTION_GROUPS = ['TRANSIT', 'PLANS_BOOKINGS', 'ACTION_NOTES'] as const
export const TIME_SLOTS = ['ANYTIME', 'MORNING', 'AFTERNOON', 'EVENING', 'SUPPER_NIGHT'] as const
export const CATEGORIES = ['TRANSIT', 'ACTIVITY', 'FOOD', 'SHOPPING', 'LODGING_LOGISTIC', 'TODO'] as const
export const BOOKING_STATUSES = ['NONE', 'NOT_BOOKED', 'BOOKED', 'BUY_AT_VENUE', 'PRE_ORDERED'] as const
export const TARGET_TYPES = ['DAY', 'CARD', 'STAY', 'RESEARCH', 'UNASSIGNED'] as const
export const BACKUP_KINDS = ['FULL', 'TEXT'] as const

/** The colours new parts take in turn. */
export const PART_COLORS = ['#4338CA', '#0D9488', '#EA580C', '#7C3AED', '#0284C7', '#D97706']

export type BackupKind = (typeof BACKUP_KINDS)[number]

export interface Trip {
  id: string
  title: string
  dateRangeLabel: string
  startDate: string | null
  endDate: string | null
  routeBreadcrumbs: string[]
  updatedAt: number
  /** The latest backup made from, or imported to, this device. Not part of backup files. */
  lastBackup: { at: number; kind: BackupKind } | null
}

export interface Part {
  id: string
  tripId: string
  order: number
  title: string
  subtitle: string
  color: string
}

export interface Day {
  id: string
  tripId: string
  partId: string | null
  date: string
  endDate: string | null
  routeLabel: string
  order: number
}

export interface Stay {
  id: string
  tripId: string
  hotelName: string
  roomDetails: string
  checkInDate: string
  checkOutDate: string
  breakfastIncluded: boolean
  freeCancellationDeadline: string | null
  notes: string
}

export interface Card {
  id: string
  tripId: string
  locationState: (typeof LOCATION_STATES)[number]
  /** `null` exactly when the card is in the backlog. */
  dayId: string | null
  sectionGroup: (typeof SECTION_GROUPS)[number]
  timeSlot: (typeof TIME_SLOTS)[number]
  /** `HH:MM`, 24-hour. */
  exactTime: string | null
  category: (typeof CATEGORIES)[number]
  title: string
  subtitleOrNotes: string
  bookingStatus: (typeof BOOKING_STATUSES)[number]
  isCompleted: boolean
  order: number
}

export interface ResearchNote {
  id: string
  tripId: string
  title: string
  partId: string | null
  linkedDayId: string | null
  tags: string[]
  content: string
  /** The cards made from lines of the content. `line` counts from 0. A card may be gone since. */
  promotions: { line: number; cardId: string }[]
  isPinned: boolean
  updatedAt: number
  order: number
}

export interface Attachment {
  id: string
  tripId: string
  fileName: string
  mimeType: string
  blob: Blob
  thumbnailBlob: Blob | null
  caption: string
  targetType: (typeof TARGET_TYPES)[number]
  dayId: string | null
  cardId: string | null
  stayId: string | null
  researchNoteId: string | null
  /** The planner column a day's screenshot was added in. `null` for the day itself and for everything else. */
  section: Card['sectionGroup'] | null
  createdAt: number
}

/** A trip together with everything that belongs to it. */
export interface TripContents {
  trip: Trip
  parts: Part[]
  days: Day[]
  stays: Stay[]
  cards: Card[]
  researchNotes: ResearchNote[]
  attachments: Attachment[]
}

/** The file types that can be attached to a trip. */
export const isSupportedType = (mimeType: string) =>
  mimeType.startsWith('image/') || mimeType === 'application/pdf'
