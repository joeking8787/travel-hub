import { expect, test } from 'vitest'
import { parseHash } from './routing'

test.each(['new', 'trip', 'research', 'planner', 'calendar', 'shared'])('#/%s opens its page', (name) => {
  expect(parseHash(`#/${name}`)).toBe(name)
})

test('query parameters do not change the page', () => {
  expect(parseHash('#/shared?error=1')).toBe('shared')
})

test.each(['', '#', '#/', '#/nope', '#/doc', '#/constructor'])('%j falls back to the welcome screen', (hash) => {
  expect(parseHash(hash)).toBe('home')
})
