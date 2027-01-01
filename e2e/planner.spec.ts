import { test as base, expect, type Locator, type Page } from '@playwright/test'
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

// The stacked days, which narrower screens show. matrix.spec.ts covers the table.
test.use({ viewport: { width: 1000, height: 720 } })

const openDemo = async (page: Page) => {
  await page.getByRole('button', { name: 'Demo Trip' }).click()
  await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
  await page.getByRole('link', { name: 'Planner', exact: true }).click()
}
const createTrip = async (page: Page, title: string, start = '', end = '') => {
  await page.getByRole('button', { name: 'Plan a new trip' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Start date').fill(start)
  await page.getByLabel('End date').fill(end)
  await page.getByRole('button', { name: 'Create trip' }).click()
}
const days = (page: Page) => page.getByRole('region', { name: 'Days', exact: true })
const dayButtons = (page: Page) => days(page).getByRole('button', { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) / })
const slot = (page: Page | Locator, name: string) => page.getByRole('region', { name, exact: true })
const edit = async (within: Page | Locator, label: string, text: string) => {
  await within.getByRole('button', { name: label }).click()
  await within.getByRole('textbox', { name: label }).fill(text)
  await within.getByRole('textbox', { name: label }).press('Enter')
}

test('there are three tabs and no document editor', async ({ page }) => {
  await expect(page.getByRole('navigation', { name: 'Pages' }).getByRole('link')).toHaveText(['Research', 'Planner', 'Calendar'])
})

test('builds a trip from nothing', async ({ page }) => {
  await createTrip(page, 'Island')
  await expect(page.getByText('Choose a start date')).toBeVisible()
  await page.getByLabel('Start date').fill('2027-03-01')
  await page.getByLabel('End date').fill('2027-03-03')
  await expect(dayButtons(page)).toHaveCount(3)

  await edit(page, 'Edit trip title', 'Island week')
  await expect(page.getByRole('link', { name: 'Open trip: Island week' })).toBeVisible()

  await page.getByRole('button', { name: 'Add part' }).click()
  await page.getByRole('textbox', { name: 'Edit part title' }).fill('PART 1: HARBOUR')
  await page.getByRole('textbox', { name: 'Edit part title' }).press('Enter')
  await edit(page, 'Edit route', 'Home -> Harbour')
  await expect(page.getByRole('article').getByText('Home → Harbour')).toBeVisible()

  await page.getByRole('button', { name: 'Add day at the end' }).click()
  await expect(page.getByRole('heading', { name: 'Thu 4 Mar' })).toBeVisible()
  await page.getByRole('button', { name: 'Remove Thu 4 Mar' }).click()
  await expect(dayButtons(page)).toHaveCount(3)
  await page.reload()
  await expect(days(page).getByText('PART 1: HARBOUR')).toBeVisible()
  await expect(page.getByRole('article').getByText('Home → Harbour')).toBeVisible()
})

test('Enter adds one item after another without leaving the field', async ({ page }) => {
  await createTrip(page, 'Island', '2027-03-01', '2027-03-01')
  await slot(page, 'Morning').getByRole('button', { name: 'Add to Morning' }).click()
  await page.keyboard.type('Market')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Arcade')
  await page.keyboard.press('Enter')
  await page.keyboard.type('14:00 Museum')
  await page.keyboard.press('Enter')
  await expect(slot(page, 'Morning').getByRole('listitem')).toHaveText([/Market/, /Arcade/])
  await expect(slot(page, 'Afternoon').getByRole('listitem')).toHaveText([/14:00.*Museum/])
  await expect(page.getByText('Added to Afternoon')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'New in Morning' })).toBeFocused()

  // Leaving the field keeps what was typed; Escape does not.
  await page.keyboard.type('Pier')
  await page.getByRole('heading', { name: 'Mon 1 Mar' }).click()
  await expect(slot(page, 'Morning').getByRole('listitem')).toHaveCount(3)
  await slot(page, 'Day Actions').getByRole('button', { name: 'Add to Day Actions' }).click()
  await page.keyboard.type('Nothing')
  await page.keyboard.press('Escape')
  await expect(slot(page, 'Day Actions').getByRole('listitem')).toHaveCount(0)
})

test('an Enter that confirms an input method suggestion adds nothing', async ({ page }) => {
  await createTrip(page, 'Island', '2027-03-01', '2027-03-01')
  await slot(page, 'Morning').getByRole('button', { name: 'Add to Morning' }).click()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.imeSetComposition', { text: 'いち', selectionStart: 2, selectionEnd: 2 })
  await page.getByRole('textbox', { name: 'New in Morning' }).evaluate((input) =>
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true })),
  )
  await cdp.send('Input.insertText', { text: '市場' })
  await expect(page.getByRole('textbox', { name: 'New in Morning' })).toHaveValue('市場')
  await expect(slot(page, 'Morning').getByRole('listitem')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(slot(page, 'Morning').getByRole('listitem')).toHaveCount(1)
})

test('cards are edited in place and deleted with undo', async ({ page }) => {
  await openDemo(page)
  await dayButtons(page).nth(1).click()
  const card = page.getByRole('listitem').filter({ hasText: 'Harbour Market' })
  await card.getByRole('button', { name: 'Booking: None' }).click()
  await card.getByRole('button', { name: 'Booking: Not Booked' }).click()
  await expect(card.getByRole('button', { name: 'Booking: Booked' })).toBeVisible()
  await card.getByRole('combobox', { name: 'Slot' }).first().selectOption('Evening')
  await expect(slot(page, 'Evening').getByText('Harbour Market')).toBeVisible()
  await page.getByRole('button', { name: 'Edit title: Harbour Market' }).click()
  await page.getByRole('textbox', { name: 'Edit title: Harbour Market' }).fill('9:30 Fish market')
  await page.keyboard.press('Enter')
  await expect(slot(page, 'Morning').getByRole('listitem')).toHaveText([/09:30.*Fish market/])

  const fish = page.getByRole('listitem').filter({ hasText: 'Fish market' })
  await fish.getByRole('button', { name: 'Details' }).click()
  await fish.getByRole('textbox', { name: 'Notes' }).fill('Go early\nBring cash')
  await fish.getByLabel('Time', { exact: true }).fill('')
  await fish.getByRole('button', { name: 'Details' }).click()
  await expect(fish.getByText('Bring cash')).toBeVisible()
  await expect(slot(page, 'Morning').getByText('09:30')).toBeHidden()

  await page.getByRole('checkbox', { name: 'Done: Print museum tickets' }).check()
  // The title is struck through once it is stored; the box itself changes sooner.
  await expect(page.getByText('Print museum tickets')).toHaveCSS('text-decoration-line', 'line-through')
  await page.reload()
  await dayButtons(page).nth(1).click()
  await expect(page.getByRole('checkbox', { name: 'Done: Print museum tickets' })).toBeChecked()

  await fish.getByRole('button', { name: 'Details' }).click()
  await fish.getByRole('button', { name: 'Delete' }).click()
  await expect(fish).toBeHidden()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(fish).toBeVisible()
})

test('moving the start moves the plan, with a reminder and undo', async ({ page }) => {
  await createTrip(page, 'Island', '2027-03-01', '2027-03-03')
  await slot(page, 'Morning').getByRole('button', { name: 'Add to Morning' }).click()
  await page.keyboard.type('Market')
  await page.keyboard.press('Enter')
  await page.getByLabel('Start date').fill('2027-03-08')
  await expect(page.getByRole('heading', { name: 'Mon 8 Mar' })).toBeVisible()
  await expect(page.getByText('Recheck bookings')).toBeVisible()
  await expect(slot(page, 'Morning').getByText('Market')).toBeVisible()
  await expect(page.getByLabel('End date')).toHaveValue('2027-03-10')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Mon 1 Mar' })).toBeVisible()
  await expect(page.getByLabel('End date')).toHaveValue('2027-03-03')
})

test('a half-typed end date never removes days, and a bad one is explained', async ({ page }) => {
  await createTrip(page, 'Island', '2027-03-01', '2027-03-20')
  await dayButtons(page).nth(14).click()
  await slot(page, 'Morning').getByRole('button', { name: 'Add to Morning' }).click()
  await page.keyboard.type('Market')
  await page.keyboard.press('Enter')
  const end = page.getByLabel('End date')
  await end.click({ position: { x: 20, y: 10 } })
  await page.keyboard.type('0318') // month and day; passes through 1 March and the 3rd
  await expect(dayButtons(page)).toHaveCount(20)
  await page.keyboard.press('Enter')
  await expect(dayButtons(page)).toHaveCount(18)
  await expect(slot(page, 'Morning').getByText('Market')).toBeVisible()
  await end.fill('2027-02-01')
  await expect(page.getByText('before the start')).toBeVisible()
  await expect(end).toHaveValue('2027-03-18')
  await end.fill('2027-03-10')
  await expect(page.getByText('1 item moved to the Backlog')).toBeVisible()
})

test('stays cover several nights and hold their own screenshots', async ({ page }) => {
  await createTrip(page, 'Island', '2027-03-01', '2027-03-04')
  const stay = page.getByRole('dialog')
  // Closing an untouched stay leaves nothing behind.
  await page.getByRole('button', { name: 'Add stay' }).click()
  await expect(stay).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(stay).toBeHidden()
  await expect(page.getByRole('button', { name: 'Add stay' })).toBeVisible()

  await page.getByRole('button', { name: 'Add stay' }).click()
  await stay.getByLabel('Hotel name').fill('Pier Hotel')
  await stay.getByLabel('Check-out').fill('2027-03-03')
  await stay.getByLabel('Rooms').fill('2 rooms')
  await stay.getByLabel('Breakfast included').check()
  await stay.getByLabel('Free cancellation until').fill('2027-02-20')
  await stay.getByLabel('Notes').fill('Quiet side')
  await page.evaluate(async () => {
    const clipboardData = new DataTransfer()
    const canvas = new OffscreenCanvas(90, 60)
    canvas.getContext('2d')!.fillRect(0, 0, 90, 60)
    clipboardData.items.add(new File([await canvas.convertToBlob()], 'map.png', { type: 'image/png' }))
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  })
  await expect(stay.getByRole('button', { name: 'View map.png' })).toBeVisible()
  await expect(stay.getByText('Attached to Pier Hotel')).toBeVisible()
  // Typed but not left: closing still saves it.
  await stay.getByLabel('Rooms').fill('3 rooms')
  await page.keyboard.press('Escape')
  await expect(stay).toBeHidden()

  const banner = page.getByRole('button', { name: 'Stay: Pier Hotel' })
  await expect(banner).toContainText('3 rooms')
  await dayButtons(page).nth(1).click()
  await expect(banner).toBeVisible()
  await dayButtons(page).nth(2).click()
  await expect(banner).toBeHidden()
  await dayButtons(page).nth(0).click()
  await banner.click()
  await expect(stay.getByLabel('Notes')).toHaveValue('Quiet side')
  await stay.getByRole('button', { name: 'Remove stay' }).click()
  await expect(banner).toBeHidden()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(banner).toBeVisible()
})

test('All Days scrolls through the trip and edits the same way', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('button', { name: 'All Days' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(5)
  await dayButtons(page).nth(3).click()
  const fourth = page.getByRole('article').nth(3)
  await expect(fourth.getByRole('heading', { level: 2 })).toBeInViewport()
  await expect.poll(async () => Math.round((await fourth.boundingBox())!.y)).toBeLessThan(120)
  await slot(fourth, 'Evening').getByRole('button', { name: 'Add to Evening' }).click()
  await page.keyboard.type('Stew')
  await page.keyboard.press('Enter')
  await expect(slot(fourth, 'Evening').getByText('Stew')).toBeVisible()
  await page.getByRole('link', { name: 'Research' }).click()
  await page.getByRole('link', { name: 'Planner', exact: true }).click()
  await page.getByRole('button', { name: '1-Day' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1)
  await expect(page.getByText('Stew')).toBeVisible()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('controls are thumb-sized and nothing overflows', async ({ page }) => {
    const check = async (within: Page | Locator) => {
      for (const control of await within
        .locator('a:visible, button:visible, input:visible:not([type=checkbox]), select:visible, textarea:visible, label:visible:has([type=checkbox])')
        .all()) {
        const box = (await control.boundingBox())!
        expect(Math.min(box.width, box.height), await control.evaluate((el) => el.outerHTML.slice(0, 200))).toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    await openDemo(page)
    await page.getByRole('button', { name: 'Day 2:' }).tap()
    await expect(page.getByText('Clockwork Museum')).toBeVisible()
    await page.getByRole('button', { name: 'Edit title: Clockwork Museum' }).tap()
    await page.getByRole('textbox', { name: 'Edit title: Clockwork Museum' }).fill('Averylongtitle'.repeat(8))
    await page.keyboard.press('Enter')
    await page.getByRole('listitem').filter({ hasText: 'Averylong' }).getByRole('button', { name: 'Details' }).tap()
    await check(page)
    await page.getByRole('button', { name: 'All Days' }).tap()
    await check(page)
    await page.getByRole('button', { name: 'Edit trip and days' }).tap()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByLabel('Start date')).toBeVisible()
    await check(sheet)
    await dayButtons(page).nth(4).tap()
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('article').nth(4).getByRole('heading', { level: 2 })).toBeInViewport()
    await page.getByRole('button', { name: '1-Day' }).tap()
    await page.getByRole('button', { name: 'Add stay' }).tap()
    await check(sheet)
  })
})
