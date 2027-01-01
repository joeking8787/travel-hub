import { expect, test } from 'vitest'
import { buildDemoTrip } from '../trips/demoTrip'
import type { Card, Day, Stay } from '../trips/model'
import { keyCards, readiness, ribbonsIn, weeksOf } from './weeks'

const day = (date: string, endDate: string | null = null) => ({ id: date, date, endDate }) as Day
const stay = (id: string, checkInDate: string, checkOutDate: string, freeCancellationDeadline: string | null = null) =>
  ({ id, checkInDate, checkOutDate, freeCancellationDeadline }) as Stay
const card = (id: string, fields: Partial<Card> = {}) =>
  ({
    id, order: 0, sectionGroup: 'PLANS_BOOKINGS', timeSlot: 'ANYTIME', exactTime: null, bookingStatus: 'NONE', isCompleted: false,
    ...fields,
  }) as Card

test('weeks run from Monday to Sunday and cover every day', () => {
  // 1 Jan 2027 is a Friday.
  const weeks = weeksOf([day('2027-01-01'), day('2027-01-02'), day('2027-01-10', '2027-01-11')])
  expect(weeks.map((week) => [week[0], week[6], week.length])).toEqual([
    ['2026-12-28', '2027-01-03', 7],
    ['2027-01-04', '2027-01-10', 7],
    ['2027-01-11', '2027-01-17', 7],
  ])
  expect(weeksOf([day('2027-01-10')])).toHaveLength(1)
  expect(weeksOf([])).toEqual([])
})

const WEEK = weeksOf([day('2027-01-11')])[0]
const ribbons = (stays: Stay[]) =>
  ribbonsIn(WEEK, stays).map(({ stay, from, to, lane, color, starts, ends }) => [stay.id, from, to, lane, color, starts, ends])

test('a ribbon covers the nights, not the check-out day', () => {
  expect(ribbons([stay('a', '2027-01-11', '2027-01-12'), stay('b', '2027-01-12', '2027-01-15')])).toEqual([
    ['a', 0, 0, 0, 0, true, true],
    ['b', 1, 3, 0, 1, true, true],
  ])
})

test('ribbons carry on across weeks and keep their color', () => {
  expect(ribbons([
    stay('gone', '2027-01-09', '2027-01-11'),
    stay('a', '2027-01-10', '2027-01-12'),
    stay('b', '2027-01-16', '2027-01-20'),
    stay('later', '2027-01-18', '2027-01-20'),
  ])).toEqual([
    ['a', 0, 0, 0, 1, false, true],
    ['b', 5, 6, 0, 2, true, false],
  ])
})

test('overlapping stays get a row each, and rows are reused', () => {
  expect(ribbons([
    stay('c', '2027-01-15', '2027-01-16'),
    stay('a', '2027-01-11', '2027-01-15'),
    stay('b', '2027-01-13', '2027-01-16'),
    stay('no nights', '2027-01-13', '2027-01-13'),
  ]).map(([id, , , lane]) => [id, lane])).toEqual([['a', 0], ['b', 1], ['c', 0]])
})

test('a busy day shows what matters most, in the order of the day', () => {
  const cards = [
    card('done', { sectionGroup: 'ACTION_NOTES', isCompleted: true }),
    card('todo', { sectionGroup: 'ACTION_NOTES' }),
    card('dinner', { timeSlot: 'EVENING', exactTime: '18:00' }),
    card('stroll', { timeSlot: 'MORNING' }),
    card('shop', { timeSlot: 'MORNING', order: 1 }),
    card('tower', { timeSlot: 'AFTERNOON', bookingStatus: 'NOT_BOOKED' }),
    card('train', { sectionGroup: 'TRANSIT' }),
  ]
  const { shown, more } = keyCards(cards)
  expect(shown.map(({ id }) => id)).toEqual(['train', 'stroll', 'tower', 'dinner'])
  expect(more).toBe(2)
  expect(keyCards(cards.slice(0, 2))).toEqual({ shown: [cards[1]], more: 0 })
})

test('readiness lists what is left to book and deadlines from today on', () => {
  const demo = buildDemoTrip(new Date('2027-01-01T12:00:00Z'))
  const plan = {
    ...demo,
    cards: [
      ...demo.cards,
      card('backlog', { dayId: null, bookingStatus: 'NOT_BOOKED' }),
      card('ticked', { dayId: 'demo-day-1', bookingStatus: 'NOT_BOOKED', isCompleted: true }),
    ],
    stays: [
      stay('late', '2027-03-02', '2027-03-03', '2027-02-20'),
      stay('today', '2027-03-01', '2027-03-02', '2027-02-10'),
      stay('past', '2027-03-01', '2027-03-02', '2027-02-09'),
      stay('none', '2027-03-01', '2027-03-02'),
    ],
  }
  const { notBooked, deadlines } = readiness(plan, '2027-02-10')
  expect(notBooked.map(({ card, day }) => [card.title ?? card.id, day?.id])).toEqual([
    ['Scenic train to Mossgate', 'demo-day-3'],
    ['Pottery workshop', 'demo-day-4'],
    ['backlog', undefined],
  ])
  expect(deadlines.map(({ id }) => id)).toEqual(['today', 'late'])
})
