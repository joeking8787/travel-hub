import { expect, test } from '@playwright/test'
import { startPages } from './server'

const background = () => getComputedStyle(document.body).backgroundColor
const DARK = 'rgb(11, 17, 32)'
const LIGHT = 'rgb(244, 246, 249)'

test('opens dark, remembers a switch to light, and always prints light', async ({ page }) => {
  const site = await startPages()
  await page.emulateMedia({ colorScheme: 'light' }) // the app's own choice, not the device's
  await page.goto(site.url)
  expect(await page.evaluate(background)).toBe(DARK)
  const ink = () => page.locator('h1').evaluate((heading) => getComputedStyle(heading).color)
  await page.emulateMedia({ media: 'print' })
  expect(await page.evaluate(background)).toBe('rgb(255, 255, 255)')
  expect(await ink()).toBe('rgb(15, 23, 42)')
  await page.emulateMedia({ media: 'screen' })

  await page.getByRole('button', { name: 'Use light mode' }).click()
  expect(await page.evaluate(background)).toBe(LIGHT)
  await page.reload()
  expect(await page.evaluate(background)).toBe(LIGHT)
  await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', '#ffffff')
  await page.getByRole('button', { name: 'Use dark mode' }).click()
  await page.reload()
  expect(await page.evaluate(background)).toBe(DARK)
  await site.stop()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('the switch is on the list of trips', async ({ page }) => {
    const site = await startPages()
    await page.goto(site.url)
    await page.getByRole('button', { name: 'Use light mode' }).tap()
    expect(await page.evaluate(background)).toBe(LIGHT)
    await site.stop()
  })
})
