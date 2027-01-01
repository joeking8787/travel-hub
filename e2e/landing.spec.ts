import { test as base, expect, type Page } from '@playwright/test'
import { startPages } from './server'

const test = base.extend<{ page: Page }>({
  // Every test here runs with the site taken down.
  page: async ({ page }, use) => {
    const site = await startPages()
    await page.goto(site.url)
    await expect(page.getByText('Offline Ready ✓')).toBeVisible()
    await site.stop()
    await use(page)
  },
})

/** A date this many days from now, on this device's calendar. */
const inDays = (count: number) => {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + count)).toISOString().slice(0, 10)
}
const monthOf = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(date))

const goHome = (page: Page) => page.getByRole('link', { name: 'all trips' }).click()
const list = (page: Page, name: string) => page.getByRole('list', { name, exact: true })
const filter = (page: Page, name: string) => page.getByRole('group', { name: 'Show trips' }).getByRole('button', { name })
const openDemo = async (page: Page) => {
  await page.getByRole('button', { name: 'Explore demo trip (5 days)' }).click()
  await expect(page.getByRole('button', { name: 'Delete trip' })).toBeVisible()
}
async function importTrip(page: Page, title: string, startDate: string | null, endDate = startDate) {
  const trip = { title, startDate, endDate, routeBreadcrumbs: ['Pinewick', 'Saltmere'] }
  await page.getByLabel('Trip backup file').setInputFiles({
    name: 'trip.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ trip, days: [] })),
  })
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await goHome(page)
}

test('without trips, it offers ways to start and says where trips are kept', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where to next?')
  await expect(page.getByRole('button', { name: 'Plan a new trip' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore demo trip (5 days)' })).toBeVisible()
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import backup' }).click()
  await choosing
  for (const type of ['.zip', '.json', '.txt']) {
    await expect(page.getByLabel('Trip backup file')).toHaveAttribute('accept', new RegExp(`\\${type}\\b`))
  }
  await expect(page.getByRole('main').getByRole('link')).toHaveCount(3)
  await expect(page.getByText('Your trips stay on this device')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Pages' }).getByRole('link')).toHaveText(['Research', 'Planner', 'Calendar'])
  await expect(page.locator('body')).not.toContainText('Synced')
})

test('the demo trip is a card with its countdown and what is in it', async ({ page }) => {
  await openDemo(page)
  await goHome(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back')
  const card = list(page, 'Upcoming trips')
  await expect(card).toContainText('Larkspur → Mossgate • 5 days')
  await expect(list(page, 'In Demo Trip').getByRole('listitem')).toHaveText(['2 Stays', '4 Backlog', '2 Notes'])

  // The countdown matches the start date, which is always a Monday at least four weeks away.
  const left = Number(/In (\d+) days/.exec(await card.innerText())?.[1])
  const start = new Date(inDays(left))
  expect(start.getUTCDay()).toBe(1)
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(start)
  await expect(card).toContainText(`${day} – `)

  await page.getByRole('button', { name: 'View itinerary: Demo Trip' }).click()
  await expect(page).toHaveURL(/#\/planner$/)
  await goHome(page)
  await card.getByText('5 days').click({ force: true }) // the card's button covers all of it
  await expect(page).toHaveURL(/#\/trip$/)
  await expect(page.getByRole('button', { name: 'Full backup' })).toBeVisible()
})

test('sorts trips by their dates, and filters and searches them', async ({ page }) => {
  await importTrip(page, 'Lake month', inDays(40), inDays(44))
  await importTrip(page, 'Under way', inDays(-2), inDays(2))
  await importTrip(page, 'Just over', inDays(-3), inDays(-1))
  await page.getByRole('button', { name: 'New Trip' }).click()
  await page.getByLabel('Title').fill('Someday')
  await page.getByRole('button', { name: 'Create trip' }).click()
  await goHome(page)

  await expect(list(page, 'Upcoming trips').getByRole('button', { name: /^View/ })).toHaveText(['View itinerary', 'View itinerary'])
  await expect(list(page, 'Upcoming trips').locator(':scope > li')).toContainText(['Under way', 'Lake month'])
  await expect(list(page, 'Upcoming trips').locator(':scope > li').first()).toContainText('Day 3 of 5')
  await expect(list(page, 'Past trips')).toContainText(`${monthOf(inDays(-3))} · 3 days`)
  await expect(list(page, 'Drafts')).toContainText('No dates yet')
  await expect(page.getByRole('group', { name: 'Show trips' }).getByRole('button')).toHaveText(
    ['All (4)', 'Upcoming (2)', 'Past (1)', 'Drafts (1)'],
  )

  await filter(page, 'Drafts').click()
  await expect(filter(page, 'Drafts')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Someday' })).toBeVisible()
  await expect(list(page, 'Upcoming trips')).toBeHidden()
  await expect(list(page, 'Past trips')).toBeHidden()

  await filter(page, 'All').click()
  const search = page.getByRole('searchbox', { name: 'Search your trips' })
  await search.fill('LAKE')
  await expect(list(page, 'Upcoming trips').locator(':scope > li')).toHaveCount(1)
  await search.fill('saltmere')
  await expect(list(page, 'Past trips')).toContainText('Just over')
  await expect(list(page, 'Drafts')).toBeHidden()
  await search.fill('nowhere')
  await expect(page.getByText('No trips match “nowhere”.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.getByRole('button', { name: 'Someday' })).toBeVisible()
})

test('a template fills in a new trip and its first to-dos', async ({ page }) => {
  await page.getByRole('link', { name: '5-day city break' }).click()
  await expect(page.getByLabel('Title')).toHaveValue('City break')
  const [start, end] = [page.getByLabel('Start date'), page.getByLabel('End date')]
  await start.fill('2031-04-28')
  await expect(end).toHaveValue('2031-05-02')
  await start.fill('2031-04-29') // still follows, as the end date was not chosen
  await expect(end).toHaveValue('2031-05-03')
  await end.fill('2031-05-01')
  await start.fill('2031-04-28')
  await expect(end).toHaveValue('2031-05-01')
  await page.getByRole('button', { name: 'Create trip' }).click()
  const backlog = page.getByRole('region', { name: 'Backlog' })
  for (const todo of ['Book a place to stay', 'Plan getting in from the airport', 'Shortlist places to eat']) {
    await expect(backlog.getByText(todo)).toBeVisible()
  }
  await goHome(page)
  await expect(list(page, 'In City break').getByRole('listitem')).toHaveText(['0 Stays', '3 Backlog'])
})

test('typing the year of a template’s start date does not leave a wrong end date', async ({ page }) => {
  await page.getByRole('link', { name: 'Weekend getaway' }).click()
  await page.getByLabel('Start date').focus()
  await page.keyboard.type('05012031')
  await expect(page.getByLabel('End date')).toHaveValue('2031-05-02')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('everything is thumb-sized, nothing overflows, and the theme switch is there', async ({ page }) => {
    const check = async () => {
      for (const control of await page.locator('a:visible, button:visible, input:visible').all()) {
        const box = (await control.boundingBox())!
        expect(Math.min(box.width, box.height), await control.innerText()).toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    await expect(page.getByRole('button', { name: 'Use light mode' })).toBeVisible()
    await check()
    await openDemo(page)
    await goHome(page)
    await importTrip(page, 'Averylongtitle'.repeat(8), inDays(5))
    await importTrip(page, 'Just over', inDays(-1))
    await expect(page.getByRole('button', { name: 'Use light mode' })).toBeVisible()
    await check()
  })
})
