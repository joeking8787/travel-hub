import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, expect, test } from 'vitest'
import { db } from '../db'
import { checkTripDates, formatDay, formatRange } from './dates'
import { addDemoTrip, buildDemoTrip } from './demoTrip'
import { BOOKING_STATUSES, CATEGORIES, TIME_SLOTS } from './model'
import { createTrip, deleteTrip, getOpenTrip, openTrip, readTrip, restoreTrip } from './tripStore'

beforeEach(async () => {
  for (const table of db.tables) await table.clear()
})

test('files shared before the upgrade are kept', async () => {
  await db.delete()
  const old = new Dexie('travel-hub')
  old.version(1).stores({ sharedInbox: '++id' })
  await old.table('sharedInbox').add({ fileName: 'map.png' })
  old.close()
  await db.open()
  expect((await db.sharedInbox.toArray()).map((f) => f.fileName)).toEqual(['map.png'])
  expect(await db.trips.count()).toBe(0)
})

test('dates create one empty day each, across a month end', async () => {
  const id = await createTrip({ title: 'A', startDate: '2028-02-28', endDate: '2028-03-01' })
  const contents = (await readTrip(id))!
  expect(contents.days.map((d) => d.date)).toEqual(['2028-02-28', '2028-02-29', '2028-03-01'])
  expect(contents.trip.dateRangeLabel).toBe('28 Feb – 1 Mar 2028')
})

test('a trip can start without dates', async () => {
  const id = await createTrip({ title: 'A', startDate: null, endDate: null })
  expect((await readTrip(id))!.days).toEqual([])
})

test('a trip can start with to-dos in its backlog', async () => {
  const id = await createTrip({ title: 'A', startDate: null, endDate: null, backlog: ['Book the car', 'Pack'] })
  const { cards } = (await readTrip(id))!
  expect(cards.map(({ title, order }) => [title, order])).toEqual([['Book the car', 0], ['Pack', 1]])
  expect(cards[0]).toMatchObject({
    locationState: 'BACKLOG', dayId: null, category: 'TODO', sectionGroup: 'ACTION_NOTES', timeSlot: 'ANYTIME', bookingStatus: 'NONE',
    isCompleted: false,
  })
})

test.each([
  [null, null, null],
  ['2027-01-01', '2027-01-01', null],
  ['2027-01-02', '2027-01-01', 'before'],
  ['2027-01-01', null, 'end date'],
  [null, '2027-01-01', 'start date'],
  ['2027-01-01', '2207-01-05', 'year'],
])('checks the dates %s to %s', async (start, end, problem) => {
  const result = checkTripDates(start, end)
  if (problem === null) expect(result).toBeNull()
  else expect(result).toContain(problem)
})

test('formats dates the way the mockups do', () => {
  expect(formatDay('2027-01-14')).toBe('Thu 14 Jan')
  expect(formatRange('2026-12-30', '2027-01-02')).toBe('30 Dec 2026 – 2 Jan 2027')
})

test('deleting a trip leaves others alone and can be undone exactly', async () => {
  const other = await createTrip({ title: 'Other', startDate: '2027-01-01', endDate: '2027-01-02' })
  const demo = await addDemoTrip()
  await openTrip(demo)
  const before = await readTrip(demo)
  const otherBefore = await readTrip(other)

  const deleted = (await deleteTrip(demo))!
  expect(await readTrip(demo)).toBeUndefined()
  expect(await db.cards.count()).toBe(0)
  expect(await db.attachments.count()).toBe(0)
  expect(await getOpenTrip()).toBeNull()
  expect(await readTrip(other)).toEqual(otherBefore)

  await restoreTrip(deleted)
  await restoreTrip(deleted)
  expect(await readTrip(demo)).toEqual(before)
})

test('adding the demo twice keeps one', async () => {
  await Promise.all([addDemoTrip(), addDemoTrip()])
  expect(await db.trips.count()).toBe(1)
})

test.each(['2027-01-01', '2027-01-03', '2027-01-04'])('the demo made on %s is an upcoming Monday-to-Friday trip', (today) => {
  const { trip, days, cards, stays, attachments } = buildDemoTrip(new Date(`${today}T12:00:00Z`))
  expect(days).toHaveLength(5)
  expect(formatDay(trip.startDate!)).toMatch(/^Mon/)
  expect(trip.startDate! > today).toBe(true)
  expect(stays).toHaveLength(2)
  expect(attachments).toHaveLength(3)
  const used = (key: 'category' | 'bookingStatus' | 'timeSlot') => new Set(cards.map((c) => c[key]))
  expect(used('category')).toEqual(new Set(CATEGORIES))
  expect(used('bookingStatus')).toEqual(new Set(BOOKING_STATUSES))
  expect(used('timeSlot')).toEqual(new Set(TIME_SLOTS))
})
