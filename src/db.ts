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

interface Setting {
  key: 'openTripId'
  value: string
}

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
