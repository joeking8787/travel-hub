import { expect, test } from 'vitest'
import { buildDemoTrip } from '../trips/demoTrip'
import { countCards, groupRows, NO_FILTER, rowsFor } from './rows'

const plan = buildDemoTrip(new Date('2027-01-01T00:00:00Z'))
const titles = (filter: Partial<typeof NO_FILTER>) =>
  rowsFor(plan, { ...NO_FILTER, ...filter }).map(({ day, cards }) => [day.order + 1, cards.map((card) => card.title)])

test('counts only what is on a day', () => {
  expect(countCards(plan.cards)).toEqual({ booked: 4, todo: 3, done: 0 })
  expect(countCards(plan.cards.map((card) => ({ ...card, isCompleted: true })))).toEqual({ booked: 4, todo: 0, done: 13 })
})

test('search finds cards, and whole days by date, route or stay', () => {
  expect(titles({ query: ' museum  booked ' })).toEqual([[2, ['Clockwork Museum']]])
  expect(titles({ query: 'mossgate inn' }).map(([day]) => day)).toEqual([3, 4])
  expect(titles({ query: 'mon' })[0][1]).toHaveLength(3)
  expect(titles({ query: 'nowhere' })).toEqual([])
})

test('filters by part and by what needs doing', () => {
  expect(titles({ partId: 'demo-part-1' }).map(([day]) => day)).toEqual([1, 2])
  expect(titles({ actionsOnly: true })).toEqual([
    [2, ['Print museum tickets']],
    [3, ['Scenic train to Mossgate']],
    [4, ['Pottery workshop']],
  ])
})

test('groups neighbouring days by part', () => {
  const rows = rowsFor(plan, NO_FILTER)
  expect(groupRows(rows, plan.parts).map(({ part, rows }) => [part?.id, rows.length])).toEqual([['demo-part-1', 2], ['demo-part-2', 3]])
  expect(groupRows(rows, [])).toHaveLength(1)
})
