import { expect, test } from 'vitest'
import { markFor, nextStart, parseLine } from './lines'

test.each([
  ['Plain', 'TEXT', false, 'Plain'],
  ['- Bullet ', 'BULLET', false, 'Bullet'],
  ['[] Task', 'TASK', false, 'Task'],
  ['  - [ ] Task', 'TASK', false, 'Task'],
  ['- [x] Done', 'TASK', true, 'Done'],
  ['[X] ', 'TASK', true, ''],
  ['-Dash', 'TEXT', false, '-Dash'],
  ['[link] text', 'TEXT', false, '[link] text'],
  ['', 'TEXT', false, ''],
])('%j is %s', (line, kind, done, text) => {
  expect(parseLine(line)).toMatchObject({ kind, done, text })
})

test('a list goes on with an unticked item, and an empty item ends it', () => {
  expect(nextStart('- a')).toBe('- ')
  expect(nextStart('  - [x] a')).toBe('  - [ ] ')
  expect(nextStart('[] a')).toBe('[ ] ')
  expect(nextStart('- ')).toBeNull()
  expect(nextStart('text')).toBe('')
})

test('a bullet or checkbox can be added, swapped and removed', () => {
  expect(markFor(parseLine('a'), 'BULLET')).toBe('- ')
  expect(markFor(parseLine('- a'), 'TASK')).toBe('[ ] ')
  expect(markFor(parseLine('- [x] a'), 'TASK')).toBe('')
  expect(markFor(parseLine('[] a'), 'BULLET')).toBe('- ')
})
