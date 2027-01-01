import 'fake-indexeddb/auto'
import { beforeEach, expect, test, vi } from 'vitest'
import { db } from '../db'
import { localToday } from '../trips/dates'
import { addDemoTrip } from '../trips/demoTrip'
import { readTrip } from '../trips/tripStore'
import {
  addAttachments, moveAttachment, removeAttachments, restoreAttachments, returnToInbox, setCaption,
} from './attachmentStore'
import { defaultDay, describeTarget, parseTargetKey, targetKey, targetOf, UNASSIGNED, type Target } from './target'

let tripId: string
const file = (name = 'map.pdf') => ({ fileName: name, blob: new Blob([name], { type: 'application/pdf' }) })

beforeEach(async () => {
  vi.restoreAllMocks()
  for (const table of db.tables) await table.clear()
  tripId = await addDemoTrip()
  await db.trips.update(tripId, { updatedAt: 1 })
})

test.each<Target>([
  { type: 'DAY', id: 'demo-day-1' },
  { type: 'DAY', id: 'demo-day-1', section: 'TRANSIT' },
  { type: 'CARD', id: 'demo-card-1' },
  { type: 'STAY', id: 'demo-stay-1' },
  { type: 'RESEARCH', id: 'demo-note-1' },
  UNASSIGNED,
])('saves to $type and marks the trip as changed', async (target) => {
  const [added] = await addAttachments({ tripId, files: [file()], target, caption: 'Map' })
  const row = (await db.attachments.get(added.id))!
  expect(targetOf(row)).toEqual(target)
  expect(parseTargetKey(targetKey(target))).toEqual(target)
  expect([row.dayId, row.cardId, row.stayId, row.researchNoteId].filter(Boolean)).toHaveLength(target.id ? 1 : 0)
  expect(row).toMatchObject({ fileName: 'map.pdf', mimeType: 'application/pdf', caption: 'Map', tripId })
  expect(await row.blob.text()).toBe('map.pdf')
  expect((await db.trips.get(tripId))!.updatedAt).toBeGreaterThan(1)
})

test('refuses an item that is gone or belongs to another trip', async () => {
  const before = await db.attachments.count()
  await db.days.put({ ...(await db.days.get('demo-day-1'))!, id: 'foreign', tripId: 'other' })
  for (const id of ['missing', 'foreign']) {
    await expect(addAttachments({ tripId, files: [file()], target: { type: 'DAY', id } })).rejects.toThrow()
  }
  expect(await db.attachments.count()).toBe(before)
})

test('shared files leave the inbox only when saved, and undo returns them', async () => {
  const receivedAt = Date.now()
  const id = await db.sharedInbox.add({ ...file(), mimeType: 'application/pdf', receivedAt })
  const shared = (await db.sharedInbox.get(id))!
  const input = { tripId, files: [shared], target: UNASSIGNED, sharedIds: [id] }

  vi.spyOn(db.attachments, 'bulkAdd').mockRejectedValueOnce(new DOMException('Full', 'QuotaExceededError'))
  await expect(addAttachments(input)).rejects.toThrow()
  expect(await db.sharedInbox.count()).toBe(1)

  const before = await db.attachments.count()
  const added = await addAttachments(input)
  expect(await db.sharedInbox.count()).toBe(0)
  await returnToInbox(added.map((a) => a.id), [shared])
  expect(await db.sharedInbox.toArray()).toEqual([shared])
  expect(await db.attachments.count()).toBe(before)
})

test('files added together keep their order', async () => {
  await db.attachments.toCollection().modify({ createdAt: 1 })
  const names = ['c.pdf', 'a.pdf', 'b.pdf']
  await addAttachments({ tripId, files: names.map(file), target: UNASSIGNED })
  expect((await readTrip(tripId))!.attachments.slice(-3).map((a) => a.fileName)).toEqual(names)
})

test('moves and captions', async () => {
  const id = 'demo-attachment-2'
  await moveAttachment(id, { type: 'STAY', id: 'demo-stay-1' })
  await setCaption(id, 'Entrance')
  expect(await db.attachments.get(id)).toMatchObject({
    targetType: 'STAY', stayId: 'demo-stay-1', cardId: null, dayId: null, caption: 'Entrance',
  })
})

test('undoing a delete is exact, and survives its item being gone', async () => {
  const before = await db.attachments.toArray()
  const removed = await removeAttachments(before.map((a) => a.id))
  expect(await db.attachments.count()).toBe(0)
  await restoreAttachments(removed)
  expect(await db.attachments.toArray()).toEqual(before)

  const card = await removeAttachments(['demo-attachment-2'])
  await db.cards.clear()
  await restoreAttachments(card)
  expect(targetOf((await db.attachments.get('demo-attachment-2'))!)).toEqual(UNASSIGNED)

  await db.trips.clear()
  await db.attachments.clear()
  await restoreAttachments(card)
  expect(await db.attachments.count()).toBe(0)
})

test('describes items and picks the default day', async () => {
  const trip = (await readTrip(tripId))!
  expect(describeTarget({ type: 'CARD', id: trip.cards[0].id }, trip)).toMatch(/^Mon .* • Flight ZZ 101 to Larkspur$/)
  const backlog = trip.cards.find((c) => c.dayId === null)!
  expect(describeTarget({ type: 'CARD', id: backlog.id }, trip)).toMatch(/^Backlog • /)
  expect(defaultDay(trip.days, trip.days[2].date)).toBe(trip.days[2])
  expect(defaultDay(trip.days, '2001-01-01')).toBe(trip.days[0])
  expect(defaultDay([], '2001-01-01')).toBeUndefined()
  expect(localToday(new Date(2027, 0, 14, 23, 30))).toBe('2027-01-14')
  expect(localToday(new Date(2027, 0, 14, 0, 30))).toBe('2027-01-14')
})
