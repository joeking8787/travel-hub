import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { addAttachments } from '../attachments/attachmentStore'
import { db } from '../db'
import { sortCards } from '../planner/slots'
import { addDays } from './dates'
import { addDemoTrip } from './demoTrip'
import type { TripContents } from './model'
import {
  addCard, addDay, addPart, addStay, addToBacklog, changeEnd, changeStart, discardEmptyStay, moveCard, PlanError, removeCard, removeDay, removePart, removeStay,
  returnToBacklog,
  updateItem, updateTrip,
} from './planStore'
import { createTrip, deleteTrip, readTrip } from './tripStore'

beforeEach(async () => {
  for (const table of db.tables) await table.clear()
})

const read = async (id: string) => (await readTrip(id))!
const week = () => createTrip({ title: 'Week', startDate: '2027-03-01', endDate: '2027-03-05' })
const dates = (trip: TripContents) => trip.days.map((d) => d.date.slice(5))
/** Everything except when it last changed and the blobs, which the change never touches. */
const comparable = ({ trip, attachments, ...rest }: TripContents) => ({
  ...rest,
  trip: { ...trip, updatedAt: 0 },
  attachments: attachments.map(({ blob, thumbnailBlob, ...links }) => links),
})
/** Applies a change to the demo trip and checks Undo puts everything back. */
async function undoable(apply: () => Promise<{ undo: () => Promise<void> }>) {
  const before = comparable(await read('demo-trip'))
  const { undo } = await apply()
  expect(comparable(await read('demo-trip'))).not.toEqual(before)
  await undo()
  expect(comparable(await read('demo-trip'))).toEqual(before)
}

test('moving the start moves days and stays but not cancellation deadlines', async () => {
  const id = await addDemoTrip()
  const before = await read(id)
  await changeStart(id, addDays(before.trip.startDate!, 7))
  const after = await read(id)
  expect(after.days.map((d) => d.date)).toEqual(before.days.map((d) => addDays(d.date, 7)))
  expect(after.stays.map((s) => [s.checkInDate, s.checkOutDate])).toEqual(
    before.stays.map((s) => [addDays(s.checkInDate, 7), addDays(s.checkOutDate, 7)]),
  )
  expect(after.stays.map((s) => s.freeCancellationDeadline)).toEqual(before.stays.map((s) => s.freeCancellationDeadline))
  expect(after.trip.endDate).toBe(addDays(before.trip.endDate!, 7))
  expect(after.trip.dateRangeLabel).not.toBe(before.trip.dateRangeLabel)
  expect(after.cards).toEqual(before.cards)
})

test('a later end adds empty days that continue the last part', async () => {
  const id = await addDemoTrip()
  const { trip } = await read(id)
  await changeEnd(id, addDays(trip.endDate!, 2))
  const after = await read(id)
  expect(after.days).toHaveLength(7)
  expect(after.days.slice(5).map((d) => d.partId)).toEqual(['demo-part-2', 'demo-part-2'])
  expect(after.trip.endDate).toBe(addDays(trip.endDate!, 2))
})

test('an earlier end keeps what was on the removed days', async () => {
  const id = await addDemoTrip()
  const { trip } = await read(id)
  const { backlogged } = await changeEnd(id, trip.startDate!)
  const after = await read(id)
  expect(after.days.map((d) => d.id)).toEqual(['demo-day-1'])
  expect(after.cards).toHaveLength(17)
  expect(after.cards.filter((c) => c.dayId === null && c.locationState === 'BACKLOG')).toHaveLength(14)
  expect(backlogged).toBe(10)
  // One stay covers the last night; the other is past the end.
  expect(after.stays.map((s) => [s.id, s.checkOutDate])).toEqual([['demo-stay-1', addDays(trip.startDate!, 1)]])
})

test('screenshots on a removed day or stay become unassigned', async () => {
  const id = await week()
  const last = (await read(id)).days[4]
  await addStay(id, last.date)
  const [stay] = (await read(id)).stays
  const files = [{ fileName: 'a.pdf', blob: new Blob(['a'], { type: 'application/pdf' }) }]
  await addAttachments({ tripId: id, files, target: { type: 'DAY', id: last.id } })
  await addAttachments({ tripId: id, files, target: { type: 'STAY', id: stay.id } })
  const { undo } = await changeEnd(id, '2027-03-03')
  const links = async () => (await read(id)).attachments.map((a) => [a.targetType, a.dayId, a.stayId]).sort()
  expect(await links()).toEqual([['UNASSIGNED', null, null], ['UNASSIGNED', null, null]])
  await undo()
  expect(await links()).toEqual([['DAY', last.id, null], ['STAY', null, stay.id]])
})

test('every structural change can be undone exactly', async () => {
  const id = await addDemoTrip()
  const { trip } = await read(id)
  await undoable(() => changeStart(id, '2030-01-01'))
  await undoable(() => changeEnd(id, trip.startDate!))
  await undoable(() => changeEnd(id, addDays(trip.endDate!, 3)))
  await undoable(() => addDay(id, 'START'))
  await undoable(() => removeDay('demo-day-1'))
  await undoable(() => removeDay('demo-day-5'))
  await undoable(() => addPart('demo-day-2'))
  await undoable(() => removePart('demo-part-1'))
  await undoable(() => removeStay('demo-stay-1'))
  await undoable(() => removeCard('demo-card-5')) // the one with a ticket
  await undoable(() => addCard('demo-day-1', 'MORNING', 'Tea'))
})

test('undo leaves later edits alone', async () => {
  const id = await addDemoTrip()
  const { trip } = await read(id)
  const { undo } = await changeStart(id, '2030-01-01')
  await updateItem('days', 'demo-day-1', { routeLabel: 'Edited' })
  await undo()
  const [day] = (await read(id)).days
  expect([day.date, day.routeLabel]).toEqual([trip.startDate, 'Edited'])
})

test('undoing an added day keeps a card put on it since', async () => {
  const id = await week()
  const { undo } = await addDay(id, 'END')
  const day = (await read(id)).days.at(-1)!
  await addCard(day.id, 'MORNING', 'Tea')
  await undo()
  const after = await read(id)
  expect(after.days).toHaveLength(5)
  expect(after.cards.map((c) => [c.title, c.dayId, c.locationState])).toEqual([['Tea', null, 'BACKLOG']])
})

test('undo does nothing once the trip is deleted', async () => {
  const id = await addDemoTrip()
  const { undo } = await removeCard('demo-card-1')
  await deleteTrip(id)
  await undo()
  expect(await db.cards.count()).toBe(0)
})

test('days are added and removed only at the ends', async () => {
  const id = await week()
  await addDay(id, 'START')
  await addDay(id, 'END')
  let trip = await read(id)
  expect(dates(trip)).toEqual(['02-28', '03-01', '03-02', '03-03', '03-04', '03-05', '03-06'])
  expect([trip.trip.startDate, trip.trip.endDate]).toEqual(['2027-02-28', '2027-03-06'])
  await expect(removeDay(trip.days[2].id)).rejects.toThrow(PlanError)
  await removeDay(trip.days[0].id)
  await removeDay(trip.days[6].id)
  trip = await read(id)
  expect(dates(trip)).toEqual(['03-01', '03-02', '03-03', '03-04', '03-05'])
  expect(trip.trip.dateRangeLabel).toBe('1 Mar – 5 Mar 2027')
})

test('the only day cannot be removed', async () => {
  const id = await createTrip({ title: 'A', startDate: '2027-03-01', endDate: '2027-03-01' })
  await expect(removeDay((await read(id)).days[0].id)).rejects.toThrow(PlanError)
})

test('removing the first day shortens the stay that started on it', async () => {
  const id = await addDemoTrip()
  const { trip } = await read(id)
  await removeDay('demo-day-1')
  expect((await read(id)).stays[0].checkInDate).toBe(addDays(trip.startDate!, 1))
})

test('a trip with no dates gets its first day from a start date', async () => {
  const id = await createTrip({ title: 'A', startDate: null, endDate: null })
  await changeStart(id, '2027-03-01')
  await changeEnd(id, '2027-03-02')
  const trip = await read(id)
  expect(dates(trip)).toEqual(['03-01', '03-02'])
  expect(trip.trip.startDate).toBe('2027-03-01')
})

test('bad dates are explained and change nothing', async () => {
  const id = await week()
  const before = await read(id)
  await expect(changeEnd(id, '2027-02-27')).rejects.toThrow('before the start')
  await expect(changeEnd(id, '2207-03-05')).rejects.toThrow('year')
  expect(await read(id)).toEqual(before)
})

test('a part runs from its day to the next part', async () => {
  const id = await week()
  const { days } = await read(id)
  await addPart(days[3].id)
  await addPart(days[0].id)
  await addPart(days[2].id)
  const { parts, days: after } = await read(id)
  expect(parts.map((p) => p.order)).toEqual([0, 1, 2])
  const index = (partId: string | null) => parts.findIndex((p) => p.id === partId)
  expect(after.map((d) => index(d.partId))).toEqual([0, 0, 1, 2, 2])
  await expect(addPart(days[2].id)).rejects.toThrow('already starts')
})

test('removing a part hands its days to the one before', async () => {
  const id = await addDemoTrip()
  await removePart('demo-part-2')
  let trip = await read(id)
  expect(new Set(trip.days.map((d) => d.partId))).toEqual(new Set(['demo-part-1']))
  expect(trip.researchNotes.find((n) => n.id === 'demo-note-2')!.partId).toBeNull()
  await removePart('demo-part-1')
  trip = await read(id)
  expect(new Set(trip.days.map((d) => d.partId))).toEqual(new Set([null]))
})

test('cards added quickly keep the order they were typed', async () => {
  const id = await week()
  const day = (await read(id)).days[0].id
  await Promise.all(['a', 'b', 'c'].map((text) => addCard(day, 'MORNING', text)))
  await addCard(day, 'TRANSIT', '08:00 Bus')
  await addCard(day, 'ACTIONS', 'Pack')
  expect((await read(id)).cards.map((c) => [c.title, c.sectionGroup, c.timeSlot, c.exactTime, c.category])).toEqual([
    ['a', 'PLANS_BOOKINGS', 'MORNING', null, 'ACTIVITY'],
    ['b', 'PLANS_BOOKINGS', 'MORNING', null, 'ACTIVITY'],
    ['c', 'PLANS_BOOKINGS', 'MORNING', null, 'ACTIVITY'],
    ['Bus', 'TRANSIT', 'MORNING', '08:00', 'TRANSIT'],
    ['Pack', 'ACTION_NOTES', 'ANYTIME', null, 'TODO'],
  ])
})

test('a stay keeps its nights when check-in passes check-out, and cannot end before it starts', async () => {
  const id = await week()
  await addStay(id, '2027-03-01')
  const stay = (await read(id)).stays[0]
  expect(stay.checkOutDate).toBe('2027-03-02')
  await updateItem('stays', stay.id, { checkOutDate: '2027-03-03' })
  await updateItem('stays', stay.id, { checkInDate: '2027-03-04' })
  expect((await read(id)).stays[0].checkOutDate).toBe('2027-03-06')
  await expect(updateItem('stays', stay.id, { checkOutDate: '2027-03-04' })).rejects.toThrow(PlanError)
})

test('edits save and mark the trip as changed', async () => {
  const id = await week()
  await db.trips.update(id, { updatedAt: 1 })
  await updateTrip(id, { title: 'New' })
  const { trip } = await read(id)
  expect(trip.title).toBe('New')
  expect(trip.updatedAt).toBeGreaterThan(1)
})

test('choosing a slot that disagrees with the time drops the time', async () => {
  const id = await addDemoTrip()
  const museum = async () => (await read(id)).cards.find((c) => c.title === 'Clockwork Museum')!
  const card = await museum()
  expect((await moveCard(card.id, 'ACTIONS')).droppedTime).toBeNull()
  expect(await museum()).toMatchObject({ sectionGroup: 'ACTION_NOTES', exactTime: '14:00' })
  const { droppedTime, undo } = await moveCard(card.id, 'EVENING')
  expect(droppedTime).toBe('14:00')
  expect(await museum()).toMatchObject({ sectionGroup: 'PLANS_BOOKINGS', timeSlot: 'EVENING', exactTime: null })
  await undo()
  expect((await museum()).exactTime).toBe('14:00')
})

test('only a stay with nothing filled in is discarded', async () => {
  const id = await week()
  const empty = await addStay(id, '2027-03-01')
  const noted = await addStay(id, '2027-03-01')
  await updateItem('stays', noted.id, { notes: 'x' })
  const pictured = await addStay(id, '2027-03-01')
  await addAttachments({
    tripId: id,
    files: [{ fileName: 'a.pdf', blob: new Blob(['a'], { type: 'application/pdf' }) }],
    target: { type: 'STAY', id: pictured.id },
  })
  for (const stay of [empty, noted, pictured]) await discardEmptyStay(stay.id)
  expect((await read(id)).stays.map((s) => s.id).sort()).toEqual([noted.id, pictured.id].sort())
})

const demoCard = async (title: string) => (await read('demo-trip')).cards.find((c) => c.title === title)!

test('backlog items are added without a day and take the given category', async () => {
  const id = await week()
  await addToBacklog(id, '14:00 Museum')
  await addToBacklog(id, 'Ramen', { category: 'FOOD' })
  const { cards } = await read(id)
  expect(cards.map((c) => [c.title, c.locationState, c.dayId, c.timeSlot, c.exactTime, c.category])).toEqual([
    ['Museum', 'BACKLOG', null, 'AFTERNOON', '14:00', 'ACTIVITY'],
    ['Ramen', 'BACKLOG', null, 'ANYTIME', null, 'FOOD'],
  ])
  expect(cards[1].order).toBeGreaterThan(cards[0].order)
})

test('assigning a backlog item schedules it after the cards already there', async () => {
  await addDemoTrip()
  const { id } = await demoCard('Salt bread bakery')
  await moveCard(id, 'MORNING', 'demo-day-2')
  await addCard('demo-day-2', 'MORNING', 'Later')
  const bakery = await demoCard('Salt bread bakery')
  expect(bakery).toMatchObject({ locationState: 'SCHEDULED', dayId: 'demo-day-2', sectionGroup: 'PLANS_BOOKINGS', timeSlot: 'MORNING' })
  expect(bakery.order).toBeGreaterThan((await demoCard('Harbour Market')).order)
  expect(bakery.order).toBeLessThan((await demoCard('Later')).order)
})

test('moving to another day without choosing a slot keeps the slot and time', async () => {
  await addDemoTrip()
  const { id } = await demoCard('Clockwork Museum')
  const { droppedTime } = await moveCard(id, null, 'demo-day-3')
  expect(droppedTime).toBeNull()
  expect(await demoCard('Clockwork Museum')).toMatchObject({ dayId: 'demo-day-3', timeSlot: 'AFTERNOON', exactTime: '14:00' })
})

test('a card cannot be moved to a day that is gone', async () => {
  await addDemoTrip()
  const { id, dayId } = await demoCard('Clockwork Museum')
  await expect(moveCard(id, null, 'nowhere')).rejects.toThrow()
  expect((await demoCard('Clockwork Museum')).dayId).toBe(dayId)
})

test('a card returned to the backlog keeps its details and screenshots', async () => {
  const id = await addDemoTrip()
  const before = await demoCard('Clockwork Museum')
  await returnToBacklog(before.id)
  const after = await demoCard('Clockwork Museum')
  expect(after).toEqual({ ...before, dayId: null, locationState: 'BACKLOG', order: expect.any(Number) })
  expect(after.order).toBeGreaterThan((await demoCard('Download offline maps')).order)
  expect((await read(id)).attachments.find((a) => a.cardId === before.id)).toBeDefined()
})

test('backlog moves can be undone exactly', async () => {
  const id = await addDemoTrip()
  const bakery = (await demoCard('Salt bread bakery')).id
  await undoable(() => addToBacklog(id, 'Tea'))
  await undoable(() => moveCard(bakery, 'TRANSIT', 'demo-day-4'))
  await undoable(() => returnToBacklog('demo-card-5'))
})

test('undoing a return keeps the card in the backlog if its day has gone', async () => {
  await addDemoTrip()
  const { id } = await demoCard('Flight ZZ 102 home')
  const { undo } = await returnToBacklog(id)
  await removeDay('demo-day-5')
  await undo()
  expect(await demoCard('Flight ZZ 102 home')).toMatchObject({ dayId: null, locationState: 'BACKLOG' })
})

const inMorning = async (id: string) =>
  sortCards((await read(id)).cards.filter((c) => c.dayId && c.timeSlot === 'MORNING' && c.sectionGroup === 'PLANS_BOOKINGS'))

test('a card can be put before another, or last', async () => {
  const id = await week()
  const day = (await read(id)).days[0].id
  for (const text of ['a', 'b', 'c', '9:00 timed']) await addCard(day, 'MORNING', text)
  await addToBacklog(id, 'new')
  const titles = async () => (await inMorning(id)).map((c) => c.title).join(' ')
  const idOf = async (title: string) => (await read(id)).cards.find((c) => c.title === title)!.id
  const { undo } = await moveCard(await idOf('c'), 'MORNING', day, await idOf('a'))
  expect(await titles()).toBe('timed c a b')
  await undo()
  expect(await titles()).toBe('timed a b c')
  await moveCard(await idOf('a'), 'MORNING', day, null)
  expect(await titles()).toBe('timed b c a')
  await moveCard(await idOf('new'), 'MORNING', day, await idOf('c'))
  expect(await titles()).toBe('timed b new c a')
  // The card it was to go before has gone: it goes last.
  await moveCard(await idOf('b'), 'MORNING', day, 'nowhere')
  expect(await titles()).toBe('timed new c a b')
})
