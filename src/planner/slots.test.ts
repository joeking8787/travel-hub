import { expect, test } from 'vitest'
import { parseEntry, placeIn, slotOf, sortCards, type Slot } from './slots'

test.each([
  ['Museum', null, 'Museum'],
  ['14:00 Museum', '14:00', 'Museum'],
  ['9:05  Museum ', '09:05', 'Museum'],
  ['2pm Museum', '14:00', 'Museum'],
  ['12:30 AM Museum', '00:30', 'Museum'],
  ['12pm Lunch', '12:00', 'Lunch'],
  ['08:05 → 15:35 Flight', '08:05', '→ 15:35 Flight'],
  ['14:00', null, '14:00'],
  ['7 Eleven run', null, '7 Eleven run'],
  ['24:00 Museum', null, '24:00 Museum'],
  ['13pm Museum', null, '13pm Museum'],
  ['360 Observatory', null, '360 Observatory'],
  ['2 pm Museum', '14:00', 'Museum'],
])('reads %j', (text, exactTime, title) => {
  expect(parseEntry(text)).toEqual({ exactTime, title })
})

test.each<[Slot, string | null, Slot]>([
  ['MORNING', null, 'MORNING'],
  ['MORNING', '14:00', 'AFTERNOON'],
  ['EVENING', '05:00', 'MORNING'],
  ['EVENING', '11:59', 'MORNING'],
  ['EVENING', '12:00', 'AFTERNOON'],
  ['MORNING', '17:00', 'EVENING'],
  ['MORNING', '21:00', 'SUPPER_NIGHT'],
  ['EVENING', '01:00', 'SUPPER_NIGHT'],
  ['MORNING', '04:30', 'MORNING'],
  ['ANYTIME', '18:00', 'EVENING'],
  ['TRANSIT', '14:00', 'TRANSIT'],
  ['ACTIONS', '14:00', 'ACTIONS'],
])('something added to %s at %s goes to %s', (slot, time, expected) => {
  expect(slotOf(placeIn(slot, time))).toBe(expected)
})

test('timed items come first, in order, and nights run past midnight', () => {
  const card = (id: string, slot: Slot, exactTime: string | null, order: number) => ({ id, exactTime, order, ...placeIn(slot, exactTime) })
  const ids = (cards: { id: string }[]) => cards.map((c) => c.id).join('')
  expect(ids(sortCards([card('c', 'AFTERNOON', null, 0), card('d', 'AFTERNOON', null, 1), card('b', 'AFTERNOON', '15:00', 2), card('a', 'AFTERNOON', '13:00', 3)]))).toBe('abcd')
  expect(ids(sortCards([card('b', 'SUPPER_NIGHT', '01:00', 0), card('a', 'SUPPER_NIGHT', '23:00', 1)]))).toBe('ab')
  expect(ids(sortCards([card('b', 'TRANSIT', '09:00', 0), card('a', 'TRANSIT', '01:00', 1)]))).toBe('ab')
})
