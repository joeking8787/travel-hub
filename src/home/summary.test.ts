import { expect, test } from 'vitest'
import type { Trip } from '../trips/model'
import { coverColors, filterTrips, phaseOf, routeLabel, sections, summarise } from './summary'

const TODAY = '2027-03-10'
const NONE = { stays: 0, backlog: 0, notes: 0 }

const trip = (startDate: string | null, endDate = startDate, fields: Partial<Trip> = {}): Trip => ({
  id: 'trip', title: 'Trip', dateRangeLabel: '', startDate, endDate, routeBreadcrumbs: [], updatedAt: 0, lastBackup: null, ...fields,
})
const summary = (...args: Parameters<typeof trip>) => summarise(trip(...args), NONE, TODAY)

test.each([
  ['starts today', '2027-03-10', '2027-03-12', 'now'],
  ['ends today', '2027-03-08', '2027-03-10', 'now'],
  ['ended yesterday', '2027-03-08', '2027-03-09', 'past'],
  ['starts tomorrow', '2027-03-11', '2027-03-12', 'upcoming'],
  ['has no dates', null, null, 'draft'],
  ['has only a start date, which has passed', '2027-03-09', null, 'past'],
] as const)('a trip that %s', (_name, start, end, phase) => {
  expect(phaseOf(trip(start, end), TODAY)).toBe(phase)
})

test.each([
  ['2027-04-10', '2027-04-12', 'In 31 days'],
  ['2027-03-12', '2027-03-12', 'In 2 days'],
  ['2027-03-11', '2027-03-12', 'Tomorrow'],
  ['2027-03-10', '2027-03-14', 'Day 1 of 5'],
  ['2027-03-08', '2027-03-12', 'Day 3 of 5'],
  ['2027-03-06', '2027-03-10', 'Day 5 of 5'],
  ['2027-03-10', '2027-03-10', 'Today'],
  ['2027-03-08', '2027-03-09', null],
  [null, null, null],
])('counts down to %s – %s', (start, end, countdown) => {
  expect(summary(start, end).countdown).toBe(countdown)
})

test('describes when a trip is, even if it was imported without a label', () => {
  expect(summary('2026-11-06', '2026-11-08', { dateRangeLabel: 'Early Nov' })).toMatchObject({
    when: 'Early Nov', month: 'Nov 2026', days: 3,
  })
  expect(summary('2026-11-06', '2026-11-08').when).toBe('6 Nov – 8 Nov 2026')
  expect(summary(null)).toMatchObject({ when: 'No dates yet', month: '', days: null })
})

test.each([
  [[], ''],
  [['A'], 'A'],
  [['A', 'A', 'B'], 'A → B'],
  [['A', 'B', 'A'], 'A → B'],
  [['A', ' ', 'A'], 'A'],
  [['A', 'B', 'C', 'D'], 'A → B → C → D'],
  [['A', 'B', 'C', 'D', 'A'], 'A → B → C → D'],
  [['A', 'B', 'C', 'D', 'E'], 'A → B → C +2'],
])('shortens the route %j', (stops, label) => {
  expect(routeLabel(stops)).toBe(label)
})

const list = [
  summary('2027-05-01', '2027-05-03', { id: 'may', title: 'Lake week', routeBreadcrumbs: ['A', 'B', 'C', 'D', 'Fernbay'] }),
  summary('2027-03-20', '2027-03-21', { id: 'soon' }),
  summary('2027-03-09', '2027-03-11', { id: 'now' }),
  summary('2026-11-29', '2026-12-02', { id: 'winter' }),
  summary('2027-01-05', '2027-01-06', { id: 'january' }),
  summary(null, null, { id: 'old idea', updatedAt: 1 }),
  summary(null, null, { id: 'new idea', updatedAt: 2 }),
]
const ids = (found: typeof list) => found.map((item) => item.trip.id)

test('every trip is in exactly one of the filters', () => {
  expect(ids(filterTrips(list, 'upcoming', ''))).toEqual(['may', 'soon', 'now'])
  expect(ids(filterTrips(list, 'past', ''))).toEqual(['winter', 'january'])
  expect(ids(filterTrips(list, 'drafts', ''))).toEqual(['old idea', 'new idea'])
  expect(filterTrips(list, 'all', '')).toEqual(list)
})

test.each([
  [' LAKE ', ['may']],
  ['fernbay', ['may']], // a stop the card has no room for
  ['20 mar', ['soon']],
  ['nov 2026', ['winter']], // as its card says
  ['nowhere', []],
])('searches for “%s”', (query, found) => {
  expect(ids(filterTrips(list, 'all', query))).toEqual(found)
})

test('searches only within the filter', () => {
  expect(filterTrips(list, 'past', 'lake')).toEqual([])
})

test('sorts trips under way first, then the soonest, the newest idea and the latest memory', () => {
  const { upcoming, drafts, past } = sections(list)
  expect(ids(upcoming)).toEqual(['now', 'soon', 'may'])
  expect(ids(drafts)).toEqual(['new idea', 'old idea'])
  expect(ids(past)).toEqual(['january', 'winter'])
})

test('covers take the colors of the first two parts, or a steady pair of their own', () => {
  expect(coverColors('a', ['#111111', '#222222', '#333333'])).toEqual(['#111111', '#222222'])
  const own = coverColors('a', [])
  expect(own[0]).not.toBe(own[1])
  expect(coverColors('a', [])).toEqual(own)
  const single = coverColors('a', ['#111111'])
  expect(single[0]).toBe('#111111')
  expect(single[1]).not.toBe('#111111')
})
