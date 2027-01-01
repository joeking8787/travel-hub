import Dexie, { type EntityTable } from 'dexie'

/** A file received from the OS share sheet that has not been assigned to a trip yet. */
export interface SharedFile {
  id: number
  fileName: string
  mimeType: string
  blob: Blob
  receivedAt: number
}

export const db = new Dexie('travel-hub') as Dexie & {
  sharedInbox: EntityTable<SharedFile, 'id'>
}

db.version(1).stores({
  sharedInbox: '++id',
})
