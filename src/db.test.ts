import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { db } from './db'

test('notes stored before promotions existed open with none', async () => {
  const old = new Dexie('travel-hub')
  old.version(2).stores({
    sharedInbox: '++id', trips: 'id', parts: 'id, tripId', days: 'id, tripId', stays: 'id, tripId', cards: 'id, tripId',
    researchNotes: 'id, tripId', attachments: 'id, tripId', settings: 'key',
  })
  await old.table('researchNotes').add({ id: 'n', tripId: 't', title: 'Old', content: 'kept' })
  old.close()
  expect(await db.researchNotes.get('n')).toEqual({ id: 'n', tripId: 't', title: 'Old', content: 'kept', promotions: [] })
})
