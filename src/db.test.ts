import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { db } from './db'

test('rows stored before a field existed open with it empty', async () => {
  const old = new Dexie('travel-hub')
  old.version(2).stores({
    sharedInbox: '++id', trips: 'id', parts: 'id, tripId', days: 'id, tripId', stays: 'id, tripId', cards: 'id, tripId',
    researchNotes: 'id, tripId', attachments: 'id, tripId', settings: 'key',
  })
  await old.table('researchNotes').add({ id: 'n', tripId: 't', title: 'Old', content: 'kept' })
  await old.table('attachments').add({ id: 'a', tripId: 't', dayId: 'd' })
  old.close()
  expect(await db.researchNotes.get('n')).toEqual({ id: 'n', tripId: 't', title: 'Old', content: 'kept', promotions: [] })
  expect(await db.attachments.get('a')).toEqual({ id: 'a', tripId: 't', dayId: 'd', section: null })
})
