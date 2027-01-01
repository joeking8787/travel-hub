import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { beforeEach, expect, test, vi } from 'vitest'
import { db } from '../db'
import { BackupError, exportTrip, importBackup, readBackup } from './backup'
import { addDemoTrip } from './demoTrip'
import type { BackupKind, TripContents } from './model'
import { readTrip } from './tripStore'

let demo: string
beforeEach(async () => {
  vi.restoreAllMocks()
  for (const table of db.tables) await table.clear()
  demo = await addDemoTrip()
})

/** Blobs compare as empty objects, so swap them for their contents. */
async function comparable(contents: TripContents | undefined) {
  const read = async (blob: Blob | null) => blob && [blob.type, await blob.text()]
  const attachments = await Promise.all(
    contents!.attachments.map(async (a) => ({
      ...a, blob: await read(a.blob), thumbnailBlob: await read(a.thumbnailBlob),
    })),
  )
  return { ...contents!, trip: { ...contents!.trip, lastBackup: null }, attachments }
}
async function wipe() {
  for (const table of db.tables) await table.clear()
}
/** Exports the demo, lets a test alter trip.json, and packs it again. */
async function tampered(kind: BackupKind, change: (json: any) => void) {
  const file = await exportTrip(demo, kind)
  if (kind === 'TEXT') {
    const json = JSON.parse(await file.text())
    change(json)
    return new Blob([JSON.stringify(json)])
  }
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const json = JSON.parse(await zip.file('trip.json')!.async('string'))
  change(json)
  zip.file('trip.json', JSON.stringify(json))
  return new Blob([await zip.generateAsync({ type: 'arraybuffer' })])
}
async function refused(file: Blob, message: string) {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const before = await comparable(await readTrip(demo))
  const error = await readBackup(file).catch((e) => e)
  expect(error).toBeInstanceOf(BackupError)
  expect(error.message).toContain(message)
  expect(await comparable(await readTrip(demo))).toEqual(before)
}

test('a full backup restores everything, images and thumbnails included', async () => {
  await db.attachments.update('demo-attachment-1', { thumbnailBlob: new Blob(['tiny'], { type: 'image/webp' }) })
  const before = await comparable(await readTrip(demo))
  const file = await exportTrip(demo, 'FULL')
  expect(file.name).toMatch(/^Demo-Trip-\d{4}-\d\d-\d\d-\d{4}\.tripbundle\.zip$/)
  await wipe()
  expect(await importBackup(await readBackup(file), 'NEW')).toBe(demo)
  expect(await comparable(await readTrip(demo))).toEqual(before)
})

test('a text backup restores everything but images', async () => {
  const before = await comparable(await readTrip(demo))
  const file = await exportTrip(demo, 'TEXT')
  expect(file.name).toMatch(/\.trip\.json$/)
  await wipe()
  await importBackup(await readBackup(file), 'NEW')
  expect(await comparable(await readTrip(demo))).toEqual({ ...before, attachments: [] })
})

test('file names survive awkward titles', async () => {
  await db.trips.update(demo, { title: ' 東京 / "Été": 1 ' })
  expect((await exportTrip(demo, 'TEXT')).name).toMatch(/^東京-Été-1-\d/)
  await db.trips.update(demo, { title: '???' })
  expect((await exportTrip(demo, 'TEXT')).name).toMatch(/^trip-\d/)
})

test('importing as new beside the original shares nothing with it', async () => {
  const before = await comparable(await readTrip(demo))
  const copyId = await importBackup(await readBackup(await exportTrip(demo, 'FULL')), 'NEW')
  const copy = (await readTrip(copyId))!
  expect(copy.trip.title).toBe('Demo Trip (copy)')
  expect(copy.cards).toHaveLength(before.cards.length)
  expect(JSON.stringify(copy)).not.toContain('"demo-')
  const ticket = copy.attachments.find((a) => a.caption === 'Museum ticket')!
  expect(copy.cards.find((c) => c.id === ticket.cardId)!.title).toBe('Clockwork Museum')
  expect(await comparable(await readTrip(demo))).toEqual(before)
})

test('replacing returns the trip to the backup', async () => {
  const before = await comparable(await readTrip(demo))
  const backup = await readBackup(await exportTrip(demo, 'FULL'))
  await db.cards.update('demo-card-1', { title: 'Changed' })
  await db.stays.clear()
  await db.cards.add({ ...before.cards[0], id: 'later' })
  await importBackup(backup, 'REPLACE')
  expect(await comparable(await readTrip(demo))).toEqual(before)
})

test('replacing from a text backup keeps the screenshots here', async () => {
  const backup = await readBackup(
    await tampered('TEXT', (json) => (json.cards = json.cards.filter((c: any) => c.title !== 'Clockwork Museum'))),
  )
  await importBackup(backup, 'REPLACE')
  const { attachments } = (await readTrip(demo))!
  expect(attachments.map((a) => a.targetType)).toEqual(['DAY', 'UNASSIGNED', 'RESEARCH'])
  expect(attachments[1]).toMatchObject({ dayId: null, cardId: null })
  expect(await attachments[1].blob.text()).toContain('Clockwork')
})

test('a failed replace leaves the trip as it was', async () => {
  const before = await comparable(await readTrip(demo))
  const backup = await readBackup(await exportTrip(demo, 'FULL'))
  vi.spyOn(db.attachments, 'bulkAdd').mockRejectedValue(new DOMException('Full', 'QuotaExceededError'))
  await expect(importBackup(backup, 'REPLACE')).rejects.toThrow('Full')
  expect(await comparable(await readTrip(demo))).toEqual(before)
})

test('a card whose day is gone goes to the backlog', async () => {
  await db.days.delete('demo-day-2')
  const { contents } = await readBackup(await exportTrip(demo, 'FULL'))
  expect(contents.cards.find((c) => c.title === 'Harbour Market')).toMatchObject({ locationState: 'BACKLOG', dayId: null })
})

test('refuses cut-off and corrupted files', async () => {
  const full = new Uint8Array(await (await exportTrip(demo, 'FULL')).arrayBuffer())
  await refused(new Blob([full.slice(0, full.length / 2)]), 'damaged')
  // Images are stored uncompressed, so this flips one byte inside one.
  const flipped = full.slice()
  flipped[new TextDecoder('latin1').decode(full).indexOf('Line A')] ^= 1
  await refused(new Blob([flipped]), 'damaged')
  const text = await (await exportTrip(demo, 'TEXT')).text()
  await refused(new Blob([text.slice(0, 500)]), 'damaged')
})

test('refuses files that are not backups', async () => {
  await refused(new Blob([]), 'isn’t a Travel Planner trip file')
  await refused(new Blob(['hello']), 'isn’t a Travel Planner trip file')
  await refused(new Blob(['null']), 'isn’t a Travel Planner trip file')
  await refused(new Blob(['{"a":1}']), 'isn’t a Travel Planner trip file')
  const zip = new JSZip().file('a.txt', 'a')
  await refused(new Blob([await zip.generateAsync({ type: 'arraybuffer' })]), 'isn’t a Travel Planner trip file')
})

test.each<[string, string, (json: any) => void]>([
  ['a newer version', 'newer version', (j) => (j.version = 2)],
  ['a missing list', 'damaged', (j) => delete j.stays],
  ['an impossible date', 'damaged', (j) => (j.days[0].date = '2027-02-30')],
  ['an unknown category', 'damaged', (j) => (j.cards[0].category = 'OTHER')],
  ['a missing image', 'damaged', (j) => (j.attachments[0].file = 'screenshots/none.png')],
  ['an unsupported file type', 'damaged', (j) => (j.attachments[0].mimeType = 'text/html')],
  ['a repeated id', 'damaged', (j) => j.cards.push(j.cards[0])],
  ['rows from another trip', 'damaged', (j) => (j.cards[0].tripId = 'x')],
])('refuses %s', async (_, message, change) => {
  await refused(await tampered('FULL', change), message)
})

test('promoted lines follow their cards into a copy, and older backups have none', async () => {
  await importBackup(await readBackup(await exportTrip(demo, 'TEXT')), 'NEW')
  const copy = (await db.trips.toArray()).find((trip) => trip.id !== demo)!
  const { researchNotes, cards } = (await readTrip(copy.id))!
  const [{ line, cardId }] = researchNotes[0].promotions
  expect(line).toBe(3)
  expect(cardId).not.toMatch(/^demo/)
  expect(cards.find((card) => card.id === cardId)!.title).toBe('Arrange luggage forwarding')

  const old = await readBackup(await tampered('TEXT', (json) => json.researchNotes.forEach((note: any) => delete note.promotions)))
  expect(old.contents.researchNotes.map((note) => note.promotions)).toEqual([[], []])
})

// --- Trip files written by hand or by an AI tool ---

/** The shape an AI tool wrote for a real trip: no format line, a date string, time ranges, saved as .txt. */
const handWritten = readFileSync(new URL('./fixtures/hand-written-trip.txt', import.meta.url), 'utf8')
const looseFile = (json: unknown) => new Blob([JSON.stringify(json)], { type: 'text/plain' })

test('a hand-written trip file imports, with time ranges kept in the notes', async () => {
  const backup = await readBackup(new Blob([handWritten], { type: 'text/plain' }))
  expect(backup.kind).toBe('TEXT')
  expect(backup.exportedAt).toBe(Date.parse('2030-05-01T09:00:00.000Z'))
  const { trip, days, stays, cards, researchNotes } = backup.contents
  expect(trip).toMatchObject({ id: 'sample-trip', title: 'Sample Coast Trip', startDate: '2030-06-03' })
  expect([days.length, stays.length, cards.length]).toEqual([3, 1, 4])
  const card = (id: string) => cards.find((c) => c.id === id)!
  // The notes already say when it lands, so they stay as they were.
  expect(card('sample-card-1')).toMatchObject({ exactTime: '13:50', subtitleOrNotes: 'Lands 19:05', dayId: 'sample-day-1' })
  expect(card('sample-card-2')).toMatchObject({ exactTime: '10:30', subtitleOrNotes: '10:30 → 12:24 · Car 3' })
  expect(card('sample-card-3')).toMatchObject({ exactTime: '18:30', subtitleOrNotes: 'Cash only' })
  expect(researchNotes[0].promotions).toEqual([])

  await wipe()
  expect(await importBackup(backup, 'NEW')).toBe('sample-trip')
  expect((await readTrip('sample-trip'))!.cards).toHaveLength(4)
})

test('a sparse trip file gets safe defaults for everything it leaves out', async () => {
  const { contents } = await readBackup(
    looseFile({
      trip: { title: 'Weekend away' },
      days: [{ id: 'd1', date: '2030-07-01' }, { date: '2030-07-02T00:00:00Z', title: 'Home' }],
      cards: [
        { title: 'Lunch', date: '2030-07-01', time: '12.30pm', category: 'food', bookingStatus: 'confirmed', timeSlot: 'lunch' },
        { title: 'Pack', sectionGroup: 'action notes', exactTime: 'after breakfast', order: '5' },
        { title: 'Mystery', category: 'SPACE', bookingStatus: 'MAYBE', dayId: 'nowhere' },
      ],
      stays: [{ name: 'Cabin', checkInDate: '2030-07-01' }],
    }),
  )
  expect(contents.trip).toMatchObject({ title: 'Weekend away', startDate: '2030-07-01', endDate: '2030-07-02', routeBreadcrumbs: [] })
  expect(contents.days[1]).toMatchObject({ date: '2030-07-02', routeLabel: 'Home', order: 1, partId: null })
  const [lunch, pack, mystery] = contents.cards
  expect(lunch).toMatchObject({
    dayId: 'd1', locationState: 'SCHEDULED', exactTime: '12:30', timeSlot: 'AFTERNOON', category: 'FOOD',
    bookingStatus: 'BOOKED', sectionGroup: 'PLANS_BOOKINGS', isCompleted: false, subtitleOrNotes: '',
  })
  expect(pack).toMatchObject({
    locationState: 'BACKLOG', dayId: null, exactTime: null, sectionGroup: 'ACTION_NOTES', subtitleOrNotes: 'after breakfast', order: 5,
  })
  expect(mystery).toMatchObject({ category: 'ACTIVITY', bookingStatus: 'NONE', locationState: 'BACKLOG', dayId: null })
  expect(contents.stays[0]).toMatchObject({ hotelName: 'Cabin', checkOutDate: '2030-07-02', breakfastIncluded: false, notes: '' })
  expect(new Set(contents.cards.map((c) => c.tripId))).toEqual(new Set([contents.trip.id]))
})

test.each<[string, unknown, string]>([
  [
    'an impossible date',
    { trip: {}, days: [{ date: '2030-06-01' }, { date: '2030-02-30', routeLabel: 'Coast' }] },
    'Day 2 (“Coast”), “date” has “2030-02-30”, which isn’t a real date',
  ],
  ['a stay with no dates', { trip: {}, days: [], stays: [{ hotelName: 'Inn' }] }, 'Stay 1 (“Inn”), “checkInDate” is missing'],
  [
    'a repeated id',
    { trip: {}, days: [], cards: [{ id: 'a', title: 'One' }, { id: 'a', title: 'Two' }] },
    'Card 2 (“Two”), “id” has the same id as item 1',
  ],
])('names the item when a trip file has %s', async (_, json, message) => {
  await refused(looseFile(json), message)
})

test('says why a trip file that isn’t valid JSON was refused', async () => {
  await refused(new Blob([handWritten.replace('"trip": {', '"trip": {,')]), 'isn’t valid JSON')
  await refused(looseFile({ schemaVersion: 2, trip: {}, days: [] }), 'newer version')
})

test('a full backup still names what it refused', async () => {
  await refused(await tampered('FULL', (j) => (j.days[1].date = '2027-02-30')), 'Try exporting it again. Day 2 (')
})
