import { expect, test, type Page } from '@playwright/test'
import { startPages } from './server'

/** What each of the two texture layers behind the page paints. */
const layers = (page: Page) =>
  page.evaluate(() =>
    ['::before', '::after'].map((layer) => {
      const { content, display, backgroundImage } = getComputedStyle(document.body, layer)
      return content === 'none' || display === 'none' ? 'none' : backgroundImage.slice(0, 8)
    }),
  )
const TEXTURE = ['radial-g', 'url("dat']
const FLAT = ['none', 'none']

const style = (page: Page, selector: string, property: string) =>
  page.locator(selector).first().evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property)

test('paints the texture on screen in both themes, and never on paper', async ({ page }) => {
  const site = await startPages()
  await page.goto(site.url)
  expect(await layers(page)).toEqual(TEXTURE)
  await page.getByRole('button', { name: 'Use light mode' }).click()
  expect(await layers(page)).toEqual(TEXTURE)
  await page.emulateMedia({ media: 'print' })
  expect(await layers(page)).toEqual(FLAT)
  await site.stop()
})

test('goes flat when the device asks for more contrast, less transparency or its own colors', async ({ page }) => {
  const site = await startPages()
  await page.goto(site.url)
  await page.emulateMedia({ contrast: 'more' })
  expect(await layers(page)).toEqual(FLAT)
  await page.emulateMedia({ contrast: null, forcedColors: 'active' })
  expect(await layers(page)).toEqual(FLAT)
  await page.emulateMedia({ forcedColors: null })
  expect(await layers(page)).toEqual(TEXTURE)
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  })
  expect(await layers(page)).toEqual(FLAT)
  await site.stop()
})

test('fills main buttons with the accent and the bars with their own color, in both themes', async ({ page }) => {
  const site = await startPages()
  await page.goto(`${site.url}#/new`)
  for (const [bar, themeColor] of [['rgb(14, 22, 38)', '#0E1626'], ['rgb(255, 255, 255)', '#ffffff']]) {
    expect(await style(page, 'button[type=submit]', 'background-color')).toBe('rgb(37, 99, 235)')
    expect(await style(page, 'button[type=submit]', 'color')).toBe('rgb(255, 255, 255)')
    expect(await style(page, 'header', 'background-color')).toBe(bar)
    expect(await style(page, 'nav.fixed', 'background-color')).toBe(bar)
    await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', themeColor)
    if (themeColor !== '#ffffff') await page.getByRole('button', { name: 'Use light mode' }).click()
  }
  await site.stop()
})
