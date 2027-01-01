import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { startPages } from './server'

const test = base.extend<{ page: Page }>({
  // Every test here runs in the demo trip's Planner, with the site taken down.
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
    const site = await startPages()
    await page.goto(site.url)
    await expect(page.getByText('Offline Ready ✓')).toBeVisible()
    await site.stop()
    await page.getByRole('button', { name: 'Demo Trip' }).click()
    await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
    await page.getByRole('link', { name: 'Planner', exact: true }).click()
    await expect(table(page)).toBeVisible()
    await use(page)
    expect(errors).toEqual([])
  },
})
test.use({ viewport: { width: 1440, height: 1000 } })

const table = (page: Page) => page.getByRole('table', { name: 'Itinerary' })
const cell = (page: Page, day: string, column: string) => page.getByRole('group', { name: new RegExp(`^${day} .*, ${column}$`) })
const cards = (within: Locator) => within.locator('li[data-capture]')
const adder = (within: Locator) => within.getByRole('textbox', { name: /^New in/ })
const title = (within: Locator, text: string) => within.getByRole('button', { name: `Edit title: ${text}` })
const backlog = (page: Page) => page.getByRole('region', { name: 'Backlog', exact: true })
const progress = (page: Page) => page.getByRole('status', { name: 'Progress' })
const headings = (page: Page) => table(page).getByRole('columnheader')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function drag(page: Page, from: Locator, to: Locator) {
  const middle = async (locator: Locator) => {
    const box = (await locator.boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as const
  }
  const [x, y] = await middle(from)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 12, y + 12, { steps: 3 })
  await page.mouse.move(...(await middle(to)), { steps: 8 })
  await page.mouse.up()
}

const paste = (page: Page) =>
  page.evaluate(async () => {
    const clipboardData = new DataTransfer()
    const canvas = new OffscreenCanvas(90, 60)
    canvas.getContext('2d')!.fillRect(0, 0, 90, 60)
    clipboardData.items.add(new File([await canvas.convertToBlob()], 'map.png', { type: 'image/png' }))
    ;(document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  })

test('each category has a column, and they fold together and back', async ({ page }) => {
  await expect(headings(page)).toHaveText(['Day / Route', 'Stay', 'Transit', 'Plans & Bookings', 'Action / Notes'])
  await expect(cell(page, 'Tue', 'Stay')).toContainText('Night 2 of 2')
  await button(page, 'Stay own column').click()
  await expect(headings(page)).toHaveText(['Day · Route · Stay', 'Transit', 'Plans & Bookings', 'Action / Notes'])
  await expect(cell(page, 'Tue', 'Stay')).toContainText('Paper Crane Hotel')
  await button(page, 'Transit').click()
  await expect(headings(page)).toHaveText(['Day · Route · Stay', 'Plans & Bookings', 'Action / Notes'])
  await button(page, 'Transit').click()

  await button(page, 'Consolidate All').click()
  await expect(headings(page)).toHaveText(['Day / Route', 'Itinerary'])
  const monday = page.getByRole('row', { name: /^Mon / })
  for (const label of ['Stay', 'Transit', 'Plans', 'Actions', 'Screenshots']) await expect(monday.getByText(label, { exact: true })).toBeVisible()
  await expect(monday.getByRole('button', { name: 'View Tram map' })).toBeVisible()
  await button(page, 'Compact').click()
  await expect(button(page, 'Compact')).toHaveAttribute('aria-pressed', 'true')

  // Remembered on this device, and not in localStorage.
  await page.reload()
  await expect(headings(page)).toHaveText(['Day / Route', 'Itinerary'])
  await expect(button(page, 'Compact')).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
  await button(page, 'Expand Columns').click()
  await expect(headings(page)).toHaveCount(4)
})

test('headings stay in view, and parts fold away', async ({ page }) => {
  await page.mouse.move(600, 600)
  await page.mouse.wheel(0, 600)
  await expect.poll(async () => Math.round((await headings(page).first().boundingBox())!.y)).toBe(56)
  await button(page, 'Collapse PART 1: LARKSPUR').click()
  await expect(page.getByRole('row', { name: /^(Mon|Tue) / })).toHaveCount(0)
  await expect(page.getByRole('row', { name: /^Wed / })).toBeVisible()
  await button(page, 'Expand PART 1: LARKSPUR').click()
  await expect(page.getByRole('row', { name: /^Mon / })).toHaveCount(1)
})

test('Enter adds one item after another, reading the time of day', async ({ page }) => {
  const plans = cell(page, 'Thu', 'Plans & Bookings')
  await adder(plans).click()
  for (const text of ['Dinner: Stew house', '14:30 Kiln tour', 'Morning: Bakery', 'Postcards']) {
    await page.keyboard.type(text)
    await page.keyboard.press('Enter')
  }
  await expect(adder(plans)).toBeFocused()
  await expect(adder(plans)).toHaveValue('')
  await expect(cards(plans)).toHaveText([/^Postcards/, /^MorningFern Valley/, /^MorningBakery/, /^Afternoon13:30 Pottery/, /^Afternoon14:30 Kiln/, /^DinnerStew house/])
  await page.reload()
  await expect(cards(plans)).toHaveCount(6)
})

test('Tab moves across cells and rows, saving on the way', async ({ page }) => {
  await adder(cell(page, 'Mon', 'Transit')).click()
  await page.keyboard.type('Airport bus')
  await page.keyboard.press('Tab')
  await expect(adder(cell(page, 'Mon', 'Plans & Bookings'))).toBeFocused()
  await expect(cards(cell(page, 'Mon', 'Transit'))).toHaveCount(2)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(cell(page, 'Tue', 'Stay').getByRole('button', { name: 'Stay: Paper Crane Hotel' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(adder(cell(page, 'Mon', 'Action / Notes'))).toBeFocused()
  // From editing a card too.
  await title(cell(page, 'Mon', 'Plans & Bookings'), 'Dumplings at Lantern Lane').click()
  await page.keyboard.type('Dumplings')
  await page.keyboard.press('Shift+Tab')
  await expect(adder(cell(page, 'Mon', 'Transit'))).toBeFocused()
  await expect(title(cell(page, 'Mon', 'Plans & Bookings'), 'Dumplings')).toBeVisible()
  // Escape lets Tab out to the other controls.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await expect(cell(page, 'Mon', 'Transit').getByRole('button', { name: /^Add screenshot to Mon/ })).toBeFocused()
})

test('text and pills are edited in place, and the counters follow', async ({ page }) => {
  await expect(progress(page)).toHaveText('4 booked3 to-do0 done')
  const plans = cell(page, 'Tue', 'Plans & Bookings')
  await title(plans, 'Clockwork Museum').click()
  await expect(page.getByRole('textbox', { name: 'Edit title: Clockwork Museum' })).toHaveValue('14:00 Clockwork Museum')
  await page.keyboard.type('18:00 Clock tower')
  await page.keyboard.press('Enter')
  await expect(cards(plans)).toHaveText([/^MorningHarbour/, /^Evening18:00 Clock tower/, /^SupperNight noodle/])
  const tower = cards(plans).filter({ hasText: 'Clock tower' })
  await tower.getByRole('button', { name: 'Booking: Booked' }).click()
  await expect(tower.getByRole('button', { name: 'Booking: Buy at Venue' })).toBeVisible()
  await expect(progress(page)).toHaveText('3 booked3 to-do0 done')

  await cards(plans).filter({ hasText: 'Harbour' }).getByRole('button', { name: 'Time of day: Morning' }).click()
  await expect(cards(plans).first()).toHaveText(/^AfternoonHarbour/)
  await expect(page.getByText('Moved to Afternoon')).toBeVisible()

  const actions = cell(page, 'Tue', 'Action / Notes')
  const tickets = cards(actions).first()
  await tickets.hover()
  await tickets.getByRole('button', { name: 'Booking: None' }).click()
  await expect(tickets.getByRole('button', { name: 'Booking: Not Booked' })).toBeFocused()
  await page.getByRole('checkbox', { name: 'Done: Print museum tickets' }).check()
  await expect(progress(page)).toHaveText('3 booked2 to-do1 done')
})

test('search, parts and action items narrow the table', async ({ page }) => {
  const rows = page.getByRole('row', { name: /^(Mon|Tue|Wed|Thu|Fri) / })
  await page.getByRole('searchbox').fill('pottery')
  await expect(rows).toHaveCount(1)
  await expect(cards(rows)).toHaveText([/Pottery workshop/])
  await adder(cell(page, 'Thu', 'Plans & Bookings')).fill('Tea')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Added “Tea”, which the filters hide')).toBeVisible()
  await page.getByRole('searchbox').fill('nowhere')
  await button(page, 'Clear filters').click()
  await expect(rows).toHaveCount(5)
  await button(page, 'PART 1: LARKSPUR').click()
  await expect(rows).toHaveCount(2)
  await button(page, 'All').first().click()
  await button(page, 'Action items only').click()
  await expect(cards(rows)).toHaveText([/Print museum tickets/, /Scenic train/, /Pottery workshop/])
})

test('a stay opens beside its cell', async ({ page }) => {
  const stay = cell(page, 'Wed', 'Stay').getByRole('button', { name: 'Stay: Mossgate Inn' })
  const from = (await stay.boundingBox())!
  await stay.click()
  const popover = page.getByRole('dialog', { name: 'Mossgate Inn' })
  await expect.poll(async () => Math.abs((await popover.boundingBox())!.x - from.x)).toBeLessThan(4)
  await popover.getByLabel('Rooms').fill('2 rooms')
  await page.keyboard.press('Escape')
  await expect(stay).toContainText('2 rooms')
  await cell(page, 'Fri', 'Stay').getByRole('button', { name: 'Add stay' }).click()
  await page.getByRole('dialog').getByLabel('Hotel name').fill('Airport Lodge')
  await page.keyboard.press('Escape')
  await expect(cell(page, 'Fri', 'Stay')).toContainText('Airport Lodge1 night')
})

test('cards are dragged from the Backlog and between cells', async ({ page }) => {
  await drag(page, title(backlog(page), 'Salt bread bakery'), cell(page, 'Tue', 'Transit'))
  await expect(cards(cell(page, 'Tue', 'Transit'))).toHaveText([/Salt bread/])
  await button(page, 'Undo').click()
  await expect(cards(backlog(page))).toHaveCount(4)
  await drag(page, title(backlog(page), 'Observatory night view'), cell(page, 'Mon', 'Plans & Bookings').getByText('15:00 Check in'))
  await expect(cards(cell(page, 'Mon', 'Plans & Bookings'))).toHaveText([/15:00/, /^AfternoonObservatory/, /Dumplings/])
  // A card with a time keeps it, wherever in the cell it lands.
  await drag(page, title(cell(page, 'Tue', 'Plans & Bookings'), 'Clockwork Museum'), title(cell(page, 'Mon', 'Plans & Bookings'), 'Dumplings at Lantern Lane'))
  await expect(cards(cell(page, 'Mon', 'Plans & Bookings')).nth(0)).toHaveText(/14:00 Clockwork/)
  await expect(page.getByText(/Moved to Mon .* • Afternoon$/)).toBeVisible()

  await button(page, 'Close Backlog').click()
  await expect(button(page, 'Open Backlog, 3 items')).toBeVisible()
  await drag(page, title(cell(page, 'Mon', 'Plans & Bookings'), 'Dumplings at Lantern Lane'), backlog(page))
  await expect(button(page, 'Open Backlog, 4 items')).toBeVisible()
  await page.reload()
  await button(page, 'Open Backlog, 4 items').click()
  await expect(cards(backlog(page)).first()).toHaveText(/Dumplings/)
})

test('a Backlog card is assigned in two clicks to the day last worked on', async ({ page }) => {
  await adder(cell(page, 'Tue', 'Transit')).click()
  const bread = cards(backlog(page)).filter({ hasText: 'Salt bread' })
  await bread.getByRole('button', { name: 'Assign' }).click()
  await bread.getByRole('button', { name: 'Morning', exact: true }).click()
  await expect(cards(cell(page, 'Tue', 'Plans & Bookings')).nth(1)).toHaveText(/^MorningSalt bread/)
  // And moved on without dragging.
  const moved = cards(cell(page, 'Tue', 'Plans & Bookings')).nth(1)
  await moved.hover()
  await moved.getByRole('button', { name: 'Details' }).click()
  await moved.getByRole('combobox', { name: 'Day' }).selectOption({ index: 2 })
  await expect(cards(cell(page, 'Wed', 'Plans & Bookings')).filter({ hasText: 'Salt bread' })).toBeVisible()
})

test('screenshots go to the cell, card or stay under the mouse', async ({ page }) => {
  const transit = cell(page, 'Tue', 'Transit')
  await transit.hover()
  await paste(page)
  await expect(page.getByText(/Attached to Tue .* • Transit/)).toBeVisible()
  await expect(transit.getByRole('button', { name: 'View map.png' })).toBeVisible()
  await cell(page, 'Tue', 'Stay').getByText('Paper Crane').hover()
  await paste(page)
  await expect(cell(page, 'Tue', 'Stay').getByRole('button', { name: 'View map.png' })).toBeVisible()
  await title(cell(page, 'Tue', 'Plans & Bookings'), 'Harbour Market').hover()
  await paste(page)
  await expect(cards(cell(page, 'Tue', 'Plans & Bookings')).first().getByRole('button', { name: 'View map.png' })).toBeVisible()

  const chooser = page.waitForEvent('filechooser')
  const actions = cell(page, 'Tue', 'Action / Notes')
  await actions.hover()
  await actions.getByRole('button', { name: /^Add screenshot to Tue/ }).click()
  await (await chooser).setFiles({ name: 'pass.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })
  await actions.getByRole('button', { name: 'View pass.pdf' }).click()
  await expect(page.getByRole('dialog', { name: 'Screenshot viewer' })).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, 'Consolidate All').click()
  await expect(page.getByRole('row', { name: /^Tue / }).getByRole('button', { name: 'View pass.pdf' })).toBeVisible()
})

test('dates and parts are edited from the heading, starting with a trip that has none', async ({ page }) => {
  await page.goto(page.url().replace(/#.*/, '#/new'))
  await page.getByLabel('Title').fill('Island')
  await button(page, 'Create trip').click()
  await expect(page.getByText('Choose a start date')).toBeVisible()
  await page.getByLabel('Start date').fill('2027-03-01')
  const sheet = page.getByRole('dialog', { name: 'Trip and days' })
  await sheet.getByLabel('End date').fill('2027-03-03')
  await sheet.getByRole('button', { name: 'Add part' }).click()
  await sheet.getByRole('textbox', { name: 'Edit part title' }).fill('PART 1: HARBOUR')
  await page.keyboard.press('Enter')
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('row', { name: /^(Mon|Tue|Wed) / })).toHaveCount(3)
  await expect(table(page).getByText('PART 1: HARBOUR')).toBeVisible()
  await button(page, 'Edit route').first().click()
  await page.getByRole('textbox', { name: 'Edit route' }).fill('Home -> Harbour')
  await page.keyboard.press('Enter')
  await expect(table(page).getByText('Home → Harbour')).toBeVisible()
  await button(page, 'Add day at the end').click()
  await button(page, 'Remove Thu 4 Mar').click()
  await expect(page.getByRole('row', { name: /^Thu / })).toHaveCount(0)
})

test('opening a day from Calendar brings its row into view', async ({ page }) => {
  await page.getByRole('link', { name: 'Calendar', exact: true }).click()
  await page.getByRole('region', { name: /^Week of/ }).getByRole('button', { name: /^Fri / }).click()
  await button(page, 'Open in Planner').click()
  await expect(page.getByRole('row', { name: /^Fri / }).getByRole('heading')).toBeInViewport()
})

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true })

  test('controls are thumb-sized and nothing overflows', async ({ page }) => {
    await cards(cell(page, 'Tue', 'Plans & Bookings')).first().getByRole('button', { name: 'Details' }).tap()
    for (const control of await table(page)
      .locator('button:visible:not([aria-hidden]), [role=button]:visible, input:visible:not([type=checkbox]), select:visible, textarea:visible, label:visible:has([type=checkbox])')
      .all()) {
      const box = (await control.boundingBox())!
      expect(Math.min(box.width, box.height), await control.evaluate((el) => el.outerHTML.slice(0, 200))).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1180)
  })
})

test('nothing overflows with the drawer open on a small laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await button(page, 'Open Backlog, 4 items').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1024)
})
