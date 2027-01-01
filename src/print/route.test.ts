import { expect, test } from 'vitest'
import { tripRoute } from './route'

test.each([
  [['Home → Larkspur', 'Larkspur', 'Larkspur → Mossgate', '', 'Mossgate -> Home'], ['Home', 'Larkspur', 'Mossgate', 'Home']],
  [['A->B->C', 'B'], ['A', 'B', 'C', 'B']],
  [['', ' '], []],
])('reads the route of %j', (labels, route) => {
  expect(tripRoute(labels.map((routeLabel) => ({ routeLabel })))).toEqual(route)
})
