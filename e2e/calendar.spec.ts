import { test as base, expect, type Page } from '@playwright/test'
import { startPages } from './server'

const test = base.extend<{ page: Page }>({
  // Every test here runs in the demo trip's calendar with the site taken down.
  page: async ({ page }, use) => {
    const site = await startPages()
    await page.goto(site.url)
    await expect(page.getByText('Offline Ready ✓')).toBeVisible()
    await site.stop()
    await page.getByRole('button', { name: 'Demo Trip' }).click()
    await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
    await page.getByRole('link', { name: 'Calendar', exact: true }).click()
    await expect(readiness(page)).toBeVisible()
    await use(page)
  },
})

const readiness = (page: Page) => page.getByRole('region', { name: 'Readiness' })
const week = (page: Page) => page.getByRole('region', { name: /^Week of/ })
const day = (page: Page, name: string) => week(page).getByRole('button', { name: new RegExp(`^${name} `) })
const peek = (page: Page, name: string) => page.getByRole('dialog', { name: new RegExp(`^${name} `) })

test('a week shows stays, plans and what is unbooked', async ({ page }) => {
  await expect(week(page)).toHaveCount(1)
  await expect(week(page).getByRole('button')).toHaveCount(5) // the weekend is not part of the trip
  await expect(day(page, 'Mon')).toContainText('Stay: Paper Crane Hotel')
  await expect(day(page, 'Mon')).toContainText('08:05 Flight ZZ 101')
  await expect(day(page, 'Tue')).toContainText('1 screenshot') // the one on a card
  await expect(day(page, 'Wed')).toContainText('1 not booked')
  await expect(day(page, 'Wed')).toContainText('Stay: Mossgate Inn')
  await expect(day(page, 'Fri')).not.toContainText('Stay:')

  // Each ribbon runs from the first night to the last, and the second starts where the first ends.
  const box = async (name: string) => (await page.locator(`[data-ribbon="${name}"]:visible`).boundingBox())!
  const column = async (name: string) => (await day(page, name).boundingBox())!
  const [first, second] = [await box('Paper Crane Hotel'), await box('Mossgate Inn')]
  expect(first.x).toBeGreaterThanOrEqual((await column('Mon')).x)
  expect(first.x + first.width).toBeGreaterThan((await column('Tue')).x + 50)
  expect(first.x + first.width).toBeLessThanOrEqual((await column('Wed')).x)
  expect(second.x).toBeGreaterThanOrEqual((await column('Wed')).x)
  expect(second.y).toBe(first.y)
  // They never cover what is written below them.
  const text = (await day(page, 'Mon').getByText('Home → Larkspur').boundingBox())!
  expect(text.y).toBeGreaterThanOrEqual(first.y + first.height)
})

test('a day opens to read, and leads to the same day in Planner', async ({ page }) => {
  // Through the ribbon, which is drawn over the day.
  const ribbon = (await page.locator('[data-ribbon="Mossgate Inn"]:visible').boundingBox())!
  await page.mouse.click(ribbon.x + 20, ribbon.y + 8)
  const drawer = peek(page, 'Wed')
  await expect(drawer.getByText('PART 2: MOSSGATE')).toBeVisible()
  await expect(drawer.getByText('Front desk closes at 22:00')).toBeVisible()
  await expect(drawer.getByRole('region', { name: 'Transit & Logistics' })).toContainText('10:30Scenic train to MossgateNot Booked')
  await expect(drawer.getByRole('textbox')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(day(page, 'Wed')).toBeFocused()

  await day(page, 'Thu').click()
  await peek(page, 'Thu').getByRole('button', { name: 'Open in Planner' }).click()
  await expect(page.getByRole('article', { name: /^Thu / })).toBeVisible()
})

test('a screenshot can be added from a day', async ({ page }) => {
  await day(page, 'Thu').click()
  const drawer = peek(page, 'Thu')
  const chooser = page.waitForEvent('filechooser')
  await drawer.getByRole('button', { name: 'Add screenshot to Pottery workshop' }).click()
  await (await chooser).setFiles({ name: 'map.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })
  await expect(drawer.getByRole('button', { name: 'View map.pdf' })).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Undo' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(day(page, 'Thu')).toContainText('1 screenshot')
  await expect(readiness(page).getByRole('button', { name: '4 Offline Screenshots' })).toBeVisible()
})

test('the readiness strip lists what to do and follows the plan', async ({ page }) => {
  await expect(readiness(page).getByRole('button', { name: /Cancel by .*: Paper Crane Hotel/ })).toBeVisible()
  await readiness(page).getByRole('button', { name: '3 Offline Screenshots' }).click()
  await expect(page.getByRole('dialog', { name: 'Screenshot viewer' }).getByText('1 / 3')).toBeVisible()
  await page.keyboard.press('Escape')

  await readiness(page).getByRole('button', { name: '2 Not Booked' }).click()
  const list = page.getByRole('dialog', { name: 'Not booked yet' })
  await expect(list.getByRole('listitem')).toHaveText([/Scenic train.*Wed .*10:30/, /Pottery workshop.*Thu /])
  await list.getByRole('button', { name: /Pottery/ }).click()
  const planned = page.getByRole('article', { name: /^Thu / })
  await planned.getByRole('button', { name: 'Booking: Not Booked' }).click()
  await expect(planned.getByRole('button', { name: 'Booking: Booked' })).toBeVisible()
  await page.getByRole('link', { name: 'Calendar', exact: true }).click()
  await expect(readiness(page).getByRole('button', { name: '1 Not Booked' })).toBeVisible()
  await expect(day(page, 'Thu')).not.toContainText('not booked')
})

test('a trip without dates says where to add them', async ({ page }) => {
  await page.getByRole('link', { name: 'Travel Planner: all trips' }).click()
  await page.getByRole('button', { name: 'Create New Trip' }).click()
  await page.getByLabel('Title').fill('Someday')
  await page.getByRole('button', { name: 'Create trip' }).click()
  await expect(page.getByText('Choose a start date')).toBeVisible()
  await page.getByRole('link', { name: 'Calendar', exact: true }).click()
  await expect(page.getByText('Nothing left to book')).toBeVisible()
  await page.getByRole('link', { name: 'Add them in Planner' }).click()
  await expect(page.getByText('Choose a start date')).toBeVisible()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('the week is a list, thumb-sized and without overflow', async ({ page }) => {
    const check = async () => {
      for (const control of await page.locator('a:visible, button:visible').all()) {
        const box = (await control.boundingBox())!
        expect(Math.min(box.width, box.height), await control.innerText()).toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    const agenda = page.getByRole('region', { name: /^Agenda for/ })
    await expect(week(page)).toHaveCount(0)
    await expect(agenda.getByRole('listitem')).toHaveCount(5)
    await expect(agenda.getByText('Paper Crane Hotel')).toHaveCount(2)
    await check()
    await agenda.getByRole('button', { name: /^Wed / }).tap()
    await expect(peek(page, 'Wed')).toBeVisible()
    await check()
    await peek(page, 'Wed').getByRole('button', { name: 'Open in Planner' }).tap()
    await expect(page.getByRole('article', { name: /^Wed / })).toBeVisible()
  })
})
