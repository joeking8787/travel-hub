import { expect, test } from 'vitest'
import { FIT, maxScale, pan, zoomAt, type Bounds } from './zoom'

const bounds: Bounds = {
  stage: { width: 400, height: 800 },
  image: { width: 400, height: 600 },
  naturalWidth: 1200,
}

test('zooming keeps the point under the cursor in place', () => {
  const point = { x: 100, y: -50 }
  const before = zoomAt(FIT, 3, { x: 0, y: 0 }, bounds)
  const after = zoomAt(before, 1.5, point, bounds)
  const under = (view: typeof FIT) => [(point.x - view.x) / view.scale, (point.y - view.y) / view.scale]
  expect(under(after)[0]).toBeCloseTo(under(before)[0])
  expect(under(after)[1]).toBeCloseTo(under(before)[1])
})

test('cannot zoom out past the fitted size, and zooming back out recentres', () => {
  const moved = pan(zoomAt(FIT, 4, { x: 0, y: 0 }, bounds), 300, 300, bounds)
  expect(zoomAt(moved, 0.01, { x: 50, y: 50 }, bounds)).toEqual(FIT)
})

test('panning stops at the edges', () => {
  const zoomed = zoomAt(FIT, 2, { x: 0, y: 0 }, bounds)
  expect(pan(zoomed, 9999, -9999, bounds)).toEqual({ scale: 2, x: 200, y: -200 })
  expect(pan(FIT, 50, 50, bounds)).toEqual(FIT)
})

test('a very tall screenshot can be zoomed past its real size', () => {
  const tall: Bounds = { stage: bounds.stage, image: { width: 43, height: 800 }, naturalWidth: 1080 }
  expect(43 * maxScale(tall)).toBeGreaterThanOrEqual(3 * 1080 - 1)
})
