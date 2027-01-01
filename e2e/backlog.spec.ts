import { test as base, expect, type CDPSession, type Locator, type Page } from '@playwright/test'
import { startPages } from './server'

const test = base.extend<{ page: Page }>({
  // Every test here runs on day 2 of the demo trip, with the site taken down.
  page: async ({ page }, use) => {
    const site = await startPages()
    await page.goto(site.url)
    await expect(page.getByText('Offline Ready ✓')).toBeVisible()
    await site.stop()
    await page.getByRole('button', { name: 'Demo Trip' }).click()
    await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
    await page.getByRole('link', { name: 'Planner', exact: true }).click()
    await page.getByRole('button', { name: /^(Day 2:|Tue )/ }).locator('visible=true').click()
    await expect(page.getByText('Clockwork Museum')).toBeVisible()
    if (page.viewportSize()!.width === 1000) await page.getByRole('button', { name: /^Backlog, / }).click()
    await use(page)
  },
})

// The stacked days with the tray open. matrix.spec.ts covers the table and its drawer.
test.use({ viewport: { width: 1000, height: 2400 } })

const backlog = (page: Page) => page.getByRole('region', { name: 'Backlog', exact: true })
const slot = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
/** Backlog items only, not the thumbnails inside them. */
const items = (within: Locator) => within.locator('li[data-capture]')
const item = (within: Locator, title: string) => items(within).filter({ hasText: title })
const input = (page: Page) => backlog(page).getByRole('textbox', { name: 'New in Backlog' })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' }).click()
const dayButton = (page: Page, weekday: string) =>
  page.getByRole('region', { name: 'Days', exact: true }).getByRole('button', { name: new RegExp(`^${weekday} `) })

const centre = async (locator: Locator) => {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
/** Drags with the mouse, from the title so that it also proves buttons do not get in the way. */
async function drag(page: Page, from: Locator, to: Locator) {
  const start = await centre(from)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 12, start.y + 12, { steps: 3 })
  const end = await centre(to)
  await page.mouse.move(end.x, end.y, { steps: 8 })
  await page.mouse.up()
}
const title = (within: Locator, text: string) => within.getByRole('button', { name: `Edit title: ${text}` })

test('the Backlog is always in view, newest first, and adds one item after another', async ({ page }) => {
  await expect(items(backlog(page))).toHaveText([/Download offline maps/, /Arrange luggage/, /Salt bread/, /Observatory/])
  await input(page).fill('Ferry ride')
  await page.keyboard.press('Enter')
  await page.keyboard.type('15:00 Glass studio')
  await page.keyboard.press('Enter')
  await expect(input(page)).toBeFocused()
  await expect(input(page)).toHaveValue('')
  await expect(items(backlog(page)).nth(0)).toHaveText(/15:00.*Glass studio/)
  await expect(items(backlog(page)).nth(1)).toHaveText(/Ferry ride/)
  await page.getByRole('button', { name: 'All Days' }).click()
  await page.mouse.wheel(0, 2000)
  await expect(input(page)).toBeInViewport()
  await page.reload()
  await expect(items(backlog(page))).toHaveCount(6)
})

test('filters narrow the Backlog, and a new item matches the one that is on', async ({ page }) => {
  const filter = (name: string) => backlog(page).getByRole('button', { name, exact: true }).click()
  await filter('To-Do')
  await expect(items(backlog(page))).toHaveText([/Download offline maps/, /Arrange luggage/])
  await filter('Shop')
  await expect(items(backlog(page))).toHaveCount(0)
  await input(page).fill('Tea tins')
  await page.keyboard.press('Enter')
  await expect(items(backlog(page))).toHaveText([/Tea tins/])
  await filter('Not booked')
  await input(page).fill('Boat tour')
  await page.keyboard.press('Enter')
  await expect(item(backlog(page), 'Boat tour').getByRole('button', { name: 'Booking: Not Booked' })).toBeVisible()
  await filter('Food')
  await expect(items(backlog(page))).toHaveText([/Salt bread/])
  await filter('All')
  await expect(items(backlog(page))).toHaveCount(6)
})

test('Backlog items are edited in place', async ({ page }) => {
  await title(backlog(page), 'Salt bread bakery').click()
  await page.keyboard.type('Corner bakery')
  await page.keyboard.press('Enter')
  const bakery = item(backlog(page), 'Corner bakery')
  await bakery.getByRole('button', { name: 'Details' }).click()
  await bakery.getByRole('textbox', { name: 'Notes' }).fill('Opens at 7')
  await bakery.getByRole('button', { name: 'Details' }).click()
  await expect(bakery.getByText('Opens at 7')).toBeVisible()
  await expect(bakery.getByRole('combobox', { name: 'Slot' })).toHaveCount(0)
})

test('assigns in two clicks to the current day, or to another one', async ({ page }) => {
  await item(backlog(page), 'Salt bread').getByRole('button', { name: 'Assign' }).click()
  await item(backlog(page), 'Salt bread').getByRole('button', { name: 'Morning', exact: true }).click()
  await expect(slot(page, 'Morning').getByText('Salt bread bakery')).toBeVisible()
  await expect(item(backlog(page), 'Salt bread')).toHaveCount(0)
  await undo(page)
  await expect(item(backlog(page), 'Salt bread')).toBeVisible()

  const observatory = item(backlog(page), 'Observatory')
  await observatory.getByRole('button', { name: 'Assign' }).click()
  await observatory.getByRole('combobox', { name: 'Day' }).selectOption({ index: 3 })
  await observatory.getByRole('button', { name: 'Evening', exact: true }).click()
  await expect(page.getByText(/Moved to Thu .* • Evening/)).toBeVisible()
  await dayButton(page, 'Thu').click()
  await expect(slot(page, 'Evening').getByText('Observatory night view')).toBeVisible()
})

test('returns a card to the Backlog and moves one to another day without dragging', async ({ page }) => {
  await item(slot(page, 'Afternoon'), 'Clockwork Museum').getByRole('button', { name: 'Return to Backlog' }).click()
  await expect(items(backlog(page)).first()).toHaveText(/14:00.*Clockwork Museum/)
  await expect(items(backlog(page)).first().getByRole('button', { name: 'View Museum ticket' })).toBeVisible()
  await undo(page)
  const museum = item(slot(page, 'Afternoon'), 'Clockwork Museum')
  await museum.getByRole('button', { name: 'Details' }).click()
  await museum.getByRole('combobox', { name: 'Day' }).selectOption({ index: 2 })
  await expect(museum).toHaveCount(0)
  await dayButton(page, 'Wed').click()
  await expect(item(slot(page, 'Afternoon'), 'Clockwork Museum')).toContainText('14:00')
})

test('drags between the Backlog, slots and days', async ({ page }) => {
  await drag(page, title(backlog(page), 'Observatory night view'), slot(page, 'Evening'))
  await expect(item(slot(page, 'Evening'), 'Observatory')).toBeVisible()
  await expect(page.getByRole('textbox', { name: /Edit title/ })).toHaveCount(0) // the drag was not a click

  await drag(page, title(slot(page, 'Afternoon'), 'Clockwork Museum'), slot(page, 'Morning'))
  await expect(page.getByText('Moved to Morning, without its 14:00 time')).toBeVisible()
  await undo(page)
  await expect(item(slot(page, 'Afternoon'), 'Clockwork Museum')).toContainText('14:00')

  await drag(page, title(slot(page, 'Afternoon'), 'Clockwork Museum'), dayButton(page, 'Wed'))
  await expect(item(slot(page, 'Afternoon'), 'Clockwork Museum')).toHaveCount(0)
  await expect(page.getByText(/Moved to Wed .* • Afternoon$/)).toBeVisible()

  await drag(page, title(slot(page, 'Morning'), 'Harbour Market'), backlog(page).getByRole('button', { name: /^Backlog, / }))
  await expect(items(backlog(page)).first()).toHaveText(/Harbour Market/)

  // Somewhere that is not a place for cards, and where it already is.
  await drag(page, title(slot(page, 'Evening'), 'Observatory night view'), page.getByRole('link', { name: 'Research' }))
  await drag(page, title(slot(page, 'Evening'), 'Observatory night view'), slot(page, 'Evening').getByRole('button', { name: 'Add to' }))
  await expect(item(slot(page, 'Evening'), 'Observatory')).toBeVisible()
})

/** Puts Alpha and Beta after Harbour Market. */
async function fillMorning(page: Page) {
  await slot(page, 'Morning').getByRole('button', { name: 'Add to Morning' }).click()
  for (const text of ['Alpha', 'Beta']) {
    await page.keyboard.type(text)
    await page.keyboard.press('Enter')
  }
  await page.keyboard.press('Escape')
  await expect(items(slot(page, 'Morning'))).toHaveText([/Harbour/, /Alpha/, /Beta/])
}

test('dragging puts a card between others, in its slot or from elsewhere', async ({ page }) => {
  await fillMorning(page)
  const morning = slot(page, 'Morning')
  /** Drops a card on the top or bottom edge of another. */
  const dropAt = async (from: Locator, onto: string, edge: 'top' | 'bottom') => {
    const start = await centre(from)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    const box = (await item(morning, onto).boundingBox())!
    const y = edge === 'top' ? box.y + 5 : box.y + box.height - 5
    await page.mouse.move(box.x + 60, y, { steps: 8 })
    await expect(page.getByTestId('dragged')).toBeVisible()
    await page.mouse.move(box.x + 62, y) // once the tray is out of the way
    await expect(item(morning, onto)).toHaveAttribute('data-insert', edge === 'top' ? 'before' : 'after')
    await page.mouse.up()
  }
  await dropAt(title(morning, 'Beta'), 'Harbour', 'top')
  await expect(items(morning)).toHaveText([/Beta/, /Harbour/, /Alpha/])
  await expect(page.locator('[data-insert]')).toHaveCount(0)
  await undo(page)
  await expect(items(morning)).toHaveText([/Harbour/, /Alpha/, /Beta/])
  await dropAt(title(morning, 'Harbour Market'), 'Alpha', 'bottom')
  await expect(items(morning)).toHaveText([/Alpha/, /Harbour/, /Beta/])
  await dropAt(title(backlog(page), 'Salt bread bakery'), 'Harbour', 'top')
  await expect(items(morning)).toHaveText([/Alpha/, /Salt bread/, /Harbour/, /Beta/])
  await page.reload()
  await dayButton(page, 'Tue').click()
  await expect(items(morning)).toHaveText([/Alpha/, /Salt bread/, /Harbour/, /Beta/])
})

test('Move up and Move down reorder without dragging', async ({ page }) => {
  await fillMorning(page)
  const morning = slot(page, 'Morning')
  const beta = item(morning, 'Beta')
  await beta.getByRole('button', { name: 'Details' }).click()
  await expect(beta.getByRole('button', { name: 'Move down' })).toBeDisabled()
  await beta.getByRole('button', { name: 'Move up' }).click()
  await expect(items(morning)).toHaveText([/Harbour/, /Beta/, /Alpha/])
  await beta.getByRole('button', { name: 'Move up' }).click()
  await expect(items(morning)).toHaveText([/Beta/, /Harbour/, /Alpha/])
  await expect(beta.getByRole('button', { name: 'Move up' })).toBeDisabled()
  await beta.getByRole('button', { name: 'Move down' }).click()
  await expect(items(morning)).toHaveText([/Harbour/, /Beta/, /Alpha/])
  // A time decides the place, so there is nothing to choose.
  const museum = item(slot(page, 'Afternoon'), 'Clockwork Museum')
  await museum.getByRole('button', { name: 'Details' }).click()
  await expect(museum.getByRole('button', { name: /^Move (up|down)$/ })).toHaveCount(0)
})

test('a drag shows what is being moved, beside the pointer', async ({ page }) => {
  const from = await centre(title(slot(page, 'Afternoon'), 'Clockwork Museum'))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const to = await centre(item(backlog(page), 'Salt bread'))
  await page.mouse.move(to.x, to.y, { steps: 8 })
  const chip = page.getByTestId('dragged')
  await expect(chip).toHaveText(/Clockwork Museum/)
  const box = (await chip.boundingBox())!
  expect(Math.abs(box.x - to.x)).toBeLessThan(40)
  expect(Math.abs(box.y - to.y)).toBeLessThan(60)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(item(slot(page, 'Afternoon'), 'Clockwork Museum')).toBeVisible()
})

test('dragging inside a text field selects text instead of moving the card', async ({ page }) => {
  await title(slot(page, 'Morning'), 'Harbour Market').click()
  const field = page.getByRole('textbox', { name: 'Edit title: Harbour Market' })
  await page.keyboard.press('End')
  const start = await centre(field)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  const end = await centre(slot(page, 'Evening'))
  await page.mouse.move(end.x, end.y, { steps: 8 })
  await expect(page.getByTestId('dragged')).toHaveCount(0)
  await page.mouse.up()
  await page.waitForTimeout(300) // long enough for a move to have been stored
  await expect(field).toBeVisible()
  await expect(slot(page, 'Evening').locator('li')).toHaveCount(0)
})

test('a file dropped on a Backlog item attaches to it', async ({ page }) => {
  await item(backlog(page), 'Salt bread').evaluate((element) => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['%PDF'], 'menu.pdf', { type: 'application/pdf' }))
    element.dispatchEvent(new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true }))
    element.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }))
  })
  await expect(page.getByText('Attached to Backlog • Salt bread bakery')).toBeVisible()
  await expect(item(backlog(page), 'Salt bread').getByRole('button', { name: 'View menu.pdf' })).toBeVisible()
})

test('a trip without dates has a Backlog, but nowhere to assign to yet', async ({ page }) => {
  await page.goto(page.url().replace(/#.*/, '#/new'))
  await page.getByLabel('Title').fill('Someday')
  await page.getByRole('button', { name: 'Create trip' }).click()
  await backlog(page).getByRole('button', { name: 'Add to Backlog' }).click()
  await input(page).fill('Lighthouse')
  await page.keyboard.press('Enter')
  await expect(item(backlog(page), 'Lighthouse')).toBeVisible()
  await expect(item(backlog(page), 'Lighthouse').getByRole('button', { name: 'Assign' })).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  const handle = (page: Page) => backlog(page).getByRole('button', { name: /^Backlog, \d+ items?$/ })
  const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', point?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  async function swipe(page: Page, from: { x: number; y: number }, dy: number) {
    const cdp = await page.context().newCDPSession(page)
    await touch(cdp, 'touchStart', from)
    for (let step = 1; step <= 5; step++) await touch(cdp, 'touchMove', { x: from.x, y: from.y + (dy * step) / 5 })
    await touch(cdp, 'touchEnd')
  }

  test('the tray opens by tap or swipe and its controls are thumb-sized', async ({ page }) => {
    await expect(handle(page)).toHaveAccessibleName('Backlog, 4 items')
    await expect(items(backlog(page)).first()).toBeHidden()
    await handle(page).tap()
    await expect(items(backlog(page)).first()).toBeVisible()
    await item(backlog(page), 'Salt bread').getByRole('button', { name: 'Assign' }).tap()
    await item(backlog(page), 'Salt bread').getByRole('button', { name: 'Details' }).tap()
    for (const control of await backlog(page)
      .locator('button:visible, input:visible:not([type=checkbox]), select:visible, textarea:visible, label:visible:has([type=checkbox])')
      .all()) {
      const box = (await control.boundingBox())!
      expect(Math.min(box.width, box.height), await control.evaluate((el) => el.outerHTML.slice(0, 200))).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await swipe(page, await centre(handle(page)), 120)
    await expect(items(backlog(page)).first()).toBeHidden()
    await swipe(page, await centre(handle(page)), -120)
    await expect(items(backlog(page)).first()).toBeVisible()
  })

  test('assigns in two taps, and the Undo message leaves the tray free', async ({ page }) => {
    await handle(page).tap()
    await item(backlog(page), 'Salt bread').getByRole('button', { name: 'Assign' }).tap()
    await item(backlog(page), 'Salt bread').getByRole('button', { name: 'Morning', exact: true }).tap()
    await expect(item(slot(page, 'Morning'), 'Salt bread')).toBeVisible()
    await handle(page).tap()
    const toast = (await page.getByRole('button', { name: 'Undo' }).boundingBox())!
    expect(toast.y + toast.height).toBeLessThanOrEqual((await handle(page).boundingBox())!.y)
  })

  test('quick add opens the tray ready to type', async ({ page }) => {
    await backlog(page).getByRole('button', { name: 'Add to Backlog' }).tap()
    await expect(input(page)).toBeFocused()
    await page.keyboard.type('Ferry ride')
    await page.keyboard.press('Enter')
    await expect(items(backlog(page)).first()).toHaveText(/Ferry ride/)
  })

  test('a long press drags a card out of the tray, which gets out of the way', async ({ page }) => {
    await handle(page).tap()
    const cdp = await page.context().newCDPSession(page)
    const bread = item(backlog(page), 'Salt bread')
    await bread.scrollIntoViewIfNeeded()
    // Let go over the tray: nothing happens, whatever slot is behind it.
    await touch(cdp, 'touchStart', await centre(title(bread, 'Salt bread bakery')))
    await expect(page.getByTestId('dragged')).toBeVisible()
    await expect(bread).not.toBeInViewport()
    await touch(cdp, 'touchMove', await centre(handle(page)))
    await touch(cdp, 'touchEnd')
    await expect(bread).toBeVisible()

    await touch(cdp, 'touchStart', await centre(title(bread, 'Salt bread bakery')))
    await expect(page.getByTestId('dragged')).toBeVisible()
    await expect(bread).not.toBeInViewport()
    const morning = await centre(slot(page, 'Morning'))
    for (let step = 1; step <= 4; step++) await touch(cdp, 'touchMove', { x: morning.x, y: morning.y - 20 + step * 5 })
    await touch(cdp, 'touchEnd')
    await expect(item(slot(page, 'Morning'), 'Salt bread')).toBeVisible()
  })

  test('a card held and let go without moving stays where it was', async ({ page }) => {
    await handle(page).tap()
    const cdp = await page.context().newCDPSession(page)
    const first = title(backlog(page), 'Download offline maps')
    const held = await centre(first)
    await touch(cdp, 'touchStart', held)
    await expect(page.getByTestId('dragged')).toBeVisible()
    await expect(first).not.toBeInViewport()
    // With the tray out of the way, the finger is over a slot, and a real finger is never quite still.
    expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)!.closest('article section'), held)).toBe(true)
    await touch(cdp, 'touchMove', { x: held.x + 3, y: held.y })
    await touch(cdp, 'touchEnd')
    await expect(page.getByTestId('dragged')).toBeHidden()
    await page.waitForTimeout(300) // long enough for a move to have been stored
    await expect(items(backlog(page))).toHaveCount(4)
    await expect(first).toBeVisible()
  })

  test('a long press reorders, and the buttons for it are thumb-sized', async ({ page }) => {
    await fillMorning(page)
    const morning = slot(page, 'Morning')
    const cdp = await page.context().newCDPSession(page)
    await item(morning, 'Alpha').evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await touch(cdp, 'touchStart', await centre(title(morning, 'Alpha')))
    await expect(page.getByTestId('dragged')).toBeVisible()
    const box = (await item(morning, 'Harbour').boundingBox())!
    for (const y of [30, 20, 10]) await touch(cdp, 'touchMove', { x: box.x + 60, y: box.y + y })
    await expect(item(morning, 'Harbour')).toHaveAttribute('data-insert', 'before')
    await touch(cdp, 'touchEnd')
    await expect(items(morning)).toHaveText([/Alpha/, /Harbour/, /Beta/])
    await item(morning, 'Alpha').getByRole('button', { name: 'Details' }).tap()
    for (const name of ['Move up', 'Move down']) {
      const size = (await item(morning, 'Alpha').getByRole('button', { name }).boundingBox())!
      expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  })

  test('a quick swipe over a card scrolls and does not drag', async ({ page }) => {
    await swipe(page, await centre(title(slot(page, 'Afternoon'), 'Clockwork Museum')), -200)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50)
    await expect(item(slot(page, 'Afternoon'), 'Clockwork Museum')).toHaveCount(1)
  })
})
