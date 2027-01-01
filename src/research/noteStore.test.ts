import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { addAttachments } from '../attachments/attachmentStore'
import { db } from '../db'
import { formatAgo } from '../trips/dates'
import { addDemoTrip } from '../trips/demoTrip'
import { removeCard } from '../trips/planStore'
import { createTrip, readTrip } from '../trips/tripStore'
import { findNotes, tagsIn } from './notes'
import { addNote, addTag, fileNote, promote, removeNote, removeTag, saveNote } from './noteStore'
import { countIn, vaultGroups } from './vault'

beforeEach(async () => {
  for (const table of db.tables) await table.clear()
  await addDemoTrip()
})

const plan = async () => (await readTrip('demo-trip'))!
const note = async (id = 'demo-note-1') => (await db.researchNotes.get(id))!
const image = (name: string) => ({ fileName: name, blob: new Blob(['x'], { type: 'application/pdf' }) })

test('saving keeps what was typed and says when, and ignores a deleted note', async () => {
  const before = await note()
  await saveNote(before.id, { title: 'Trams' })
  await saveNote(before.id, { content: '- one' })
  expect(await note()).toMatchObject({ title: 'Trams', content: '- one', tags: before.tags })
  expect((await note()).updatedAt).toBeGreaterThanOrEqual(before.updatedAt)
  await saveNote('gone', { title: 'x' })
  expect(await db.researchNotes.count()).toBe(2)
})

test('a new note reuses an empty one, but never one with a screenshot', async () => {
  const first = await addNote('demo-trip', { tags: ['Food'] })
  expect(await note(first.id)).toMatchObject({ tags: ['Food'], partId: null, order: 2, promotions: [] })
  const again = await addNote('demo-trip', { partId: 'demo-part-1' })
  expect(again.id).toBe(first.id)
  expect(await note(first.id)).toMatchObject({ tags: [], partId: 'demo-part-1' })
  await addAttachments({ tripId: 'demo-trip', files: [image('a')], target: { type: 'RESEARCH', id: first.id } })
  expect((await addNote('demo-trip')).id).not.toBe(first.id)
})

test('tags are added once whatever their case, and filing leaves the time alone', async () => {
  const { updatedAt } = await note()
  await addTag('demo-note-1', 'transit')
  await addTag('demo-note-1', 'Cards')
  expect((await note()).tags).toEqual(['Transit', 'Cards'])
  const { undo } = await removeTag('demo-note-1', 'Transit')
  expect((await note()).tags).toEqual(['Cards'])
  await undo()
  expect((await note()).tags).toEqual(['Transit', 'Cards'])
  await fileNote('demo-note-1', { isPinned: false })
  expect((await note()).updatedAt).toBe(updatedAt)
})

test('removing a note frees its screenshots, and Undo puts both back', async () => {
  const before = await note()
  const { undo } = await removeNote('demo-note-1')
  expect((await db.attachments.get('demo-attachment-3'))!.targetType).toBe('UNASSIGNED')
  expect((await plan()).cards).toHaveLength(17)
  await undo()
  expect(await note()).toEqual(before)
  expect(await db.attachments.get('demo-attachment-3')).toMatchObject({ targetType: 'RESEARCH', researchNoteId: 'demo-note-1' })
})

test('a line becomes an idea, a to-do or a card on a day', async () => {
  const text = { content: 'a\nb', promotions: [{ line: 1, cardId: 'new-1' }] }
  await promote('demo-note-2', text, 'new-1', 'Waterfall', { type: 'IDEA' })
  expect(await db.cards.get('new-1')).toMatchObject({ title: 'Waterfall', locationState: 'BACKLOG', category: 'ACTIVITY' })
  expect(await note('demo-note-2')).toMatchObject(text)
  await promote('demo-note-2', text, 'new-2', 'Buy tickets', { type: 'TODO' })
  expect(await db.cards.get('new-2')).toMatchObject({ locationState: 'BACKLOG', category: 'TODO', sectionGroup: 'ACTION_NOTES' })
  const { undo } = await promote('demo-note-2', text, 'new-3', '14:00 Gallery', { type: 'DAY', dayId: 'demo-day-4', slot: 'MORNING' })
  expect(await db.cards.get('new-3')).toMatchObject({
    title: 'Gallery', exactTime: '14:00', timeSlot: 'AFTERNOON', dayId: 'demo-day-4', locationState: 'SCHEDULED',
  })
  await saveNote('demo-note-2', { content: 'typed since' })
  await undo()
  expect(await db.cards.get('new-3')).toBeUndefined()
  expect((await note('demo-note-2')).content).toBe('typed since')
})

test('a failed promotion changes nothing', async () => {
  const before = await plan()
  await expect(
    promote('demo-note-2', { content: 'x', promotions: [] }, 'new', 'x', { type: 'DAY', dayId: 'gone', slot: 'MORNING' }),
  ).rejects.toThrow()
  expect((await plan()).researchNotes).toEqual(before.researchNotes)
  expect((await plan()).cards).toEqual(before.cards)
})

test('notes are found by every word, part and tag, pinned first and then the latest', async () => {
  const { id } = await addNote('demo-trip', { tags: ['food'] })
  await saveNote(id, { title: 'Late', content: 'noodles' })
  await db.researchNotes.update(id, { updatedAt: Date.now() + 1000 })
  const { researchNotes } = await plan()
  const titles = (...args: [string, Parameters<typeof findNotes>[2]]) => findNotes(researchNotes, ...args).map((n) => n.title)
  expect(titles('', null)).toEqual(['Getting around', 'Late', 'Mossgate ideas'])
  expect(titles('TRAM airport', null)).toEqual(['Getting around'])
  expect(titles('tram noodles', null)).toEqual([])
  expect(titles('', { type: 'TAG', value: 'Food' })).toEqual(['Late', 'Mossgate ideas'])
  expect(titles('', { type: 'PART', value: 'demo-part-2' })).toEqual(['Mossgate ideas'])
  expect(tagsIn(researchNotes)).toEqual(['Food', 'Transit', 'Walks'])
})

test('the vault sorts every screenshot by where it belongs', async () => {
  const add = (name: string, target: Parameters<typeof addAttachments>[0]['target']) =>
    addAttachments({ tripId: 'demo-trip', files: [image(name)], target })
  await add('loose', { type: 'UNASSIGNED', id: null })
  await add('room', { type: 'STAY', id: 'demo-stay-2' })
  const idea = (await plan()).cards.find((card) => card.dayId === null)!
  await add('idea', { type: 'CARD', id: idea.id })
  const now = await plan()
  const names = (filter: Parameters<typeof vaultGroups>[1]) =>
    vaultGroups(now, filter).map((group) => group.items.map((item) => item.fileName))
  expect(countIn(vaultGroups(now, 'ALL'))).toBe(6)
  expect(names('UNASSIGNED')).toEqual([['loose']])
  expect(names('DAY')).toEqual([['tram-map.svg'], ['museum-ticket.svg'], ['room']])
  expect(names('RESEARCH')).toEqual([['train-times.svg']])
  await removeCard(idea.id)
  expect(vaultGroups(await plan(), 'UNASSIGNED')[0].items).toHaveLength(2)
  expect(vaultGroups((await readTrip(await createTrip({ title: 'E', startDate: null, endDate: null })))!, 'ALL')).toEqual([])
})

test('times are told from now', () => {
  const now = Date.UTC(2027, 0, 20, 12)
  const minute = 60_000
  expect([0, 5, 59, 60, 1439, 1440, 6 * 1440].map((m) => formatAgo(now - m * minute, now))).toEqual([
    'just now', '5m ago', '59m ago', '1h ago', '23h ago', '1d ago', '6d ago',
  ])
  expect(formatAgo(now - 10 * 1440 * minute, now)).toBe('10 Jan')
})
