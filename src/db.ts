import Dexie, { type EntityTable } from 'dexie'
import type { Attachment, Card, Day, Part, ResearchNote, Stay, Trip } from './trips/model'

/** A file received from the OS share sheet that has not been assigned to a trip yet. */
export interface SharedFile {
  id: number
  fileName: string
  mimeType: string
  blob: Blob
  receivedAt: number
}

/** How the desktop Planner is laid out on this device. */
export interface PlannerLayout {
  /** Every category in one column, instead of one each. */
  consolidated: boolean
  compact: boolean
  /** Whether stays have a column of their own. Otherwise they are shown with the day. */
  stayColumn: boolean
  hidden: Card['sectionGroup'][]
  /** `null` until chosen, which leaves it to the width of the screen. */
  backlogOpen: boolean | null
}

type Setting = { key: 'openTripId'; value: string } | { key: 'plannerLayout'; value: Partial<PlannerLayout> }

export const db = new Dexie('travel-hub') as Dexie & {
  sharedInbox: EntityTable<SharedFile, 'id'>
  trips: EntityTable<Trip, 'id'>
  parts: EntityTable<Part, 'id'>
  days: EntityTable<Day, 'id'>
  stays: EntityTable<Stay, 'id'>
  cards: EntityTable<Card, 'id'>
  researchNotes: EntityTable<ResearchNote, 'id'>
  attachments: EntityTable<Attachment, 'id'>
  settings: EntityTable<Setting, 'key'>
}

db.version(1).stores({
  sharedInbox: '++id',
})

db.version(2).stores({
  trips: 'id',
  parts: 'id, tripId',
  days: 'id, tripId',
  stays: 'id, tripId',
  cards: 'id, tripId',
  researchNotes: 'id, tripId',
  attachments: 'id, tripId',
  settings: 'key',
})

// Research notes gained `promotions`.
db.version(3)
  .stores({})
  .upgrade((upgrade) => upgrade.table<ResearchNote>('researchNotes').toCollection().modify({ promotions: [] }))

// Screenshots of a day gained `section`.
db.version(4)
  .stores({})
  .upgrade((upgrade) => upgrade.table<Attachment>('attachments').toCollection().modify({ section: null }))
