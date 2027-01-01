import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { startPages } from './server'

const test = base.extend<{ page: Page }>({
  // Every test here runs in the demo trip's research with the site taken down.
  page: async ({ page }, use) => {
    const site = await startPages()
    await page.goto(site.url)
    await expect(page.getByText('Offline Ready ✓')).toBeVisible()
    await site.stop()
    await page.getByRole('button', { name: 'Demo Trip' }).click()
    await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
    await page.getByRole('link', { name: 'Research', exact: true }).click()
    await expect(notes(page)).toBeVisible()
    const errors: Error[] = []
    page.on('pageerror', (error) => errors.push(error))
    await use(page)
    expect(errors).toEqual([])
  },
})

const notes = (page: Page) => page.getByRole('list', { name: 'Notes' })
const text = (page: Page) => page.getByRole('textbox', { name: 'Note', exact: true })
const line = (page: Page, content: string) => page.locator('.cm-line').filter({ hasText: content })
const saved = (page: Page) => expect(page.getByRole('article').getByText('Saved ✓')).toBeVisible()
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Promote to' })
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Line' })

/** Puts the cursor at the end of a line. */
async function goTo(page: Page, content: string) {
  await line(page, content).click()
  await page.keyboard.press('End')
}

const stored = (page: Page, title: string) =>
  page.evaluate(
    (title) =>
      new Promise<{ content: string; promotions: { line: number }[] }>((resolve) => {
        const open = indexedDB.open('travel-hub')
        open.onsuccess = () => {
          const all = open.result.transaction('researchNotes').objectStore('researchNotes').getAll()
          all.onsuccess = () => {
            open.result.close()
            resolve(all.result.find((row) => row.title === title))
          }
        }
      }),
    title,
  )

async function thumbSized(controls: Locator) {
  for (const control of await controls.all()) {
    const box = (await control.boundingBox())!
    expect(Math.min(box.width, box.height), await control.evaluate((el) => el.outerHTML.slice(0, 200))).toBeGreaterThanOrEqual(44)
  }
}

test('a new note saves itself as it is typed, lists and checkboxes included', async ({ page }) => {
  await page.getByRole('button', { name: 'New Research Note' }).click()
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused()
  await page.keyboard.type('Packing')
  await page.keyboard.press('Enter')
  await expect(text(page)).toBeFocused()
  await page.keyboard.type('- Socks')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Hat')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter') // an empty item ends the list
  await page.keyboard.type('[] Passport')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Charger')
  await saved(page)
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  expect((await stored(page, 'Packing')).content).toBe('- Socks\n- Hat\n[] Passport\n[ ] Charger')

  await page.getByRole('checkbox', { name: 'Done: Passport' }).check()
  await saved(page)
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Packing')
  await expect(page.getByRole('checkbox', { name: 'Done: Passport' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Done: Charger' })).not.toBeChecked()
  await expect(notes(page).getByRole('listitem')).toHaveText([/Getting around/, /Packing.*just now/, /Mossgate ideas/])
})

test('typing is kept when leaving straight away', async ({ page }) => {
  await goTo(page, 'Last tram')
  await page.keyboard.type(' sharp')
  await page.getByRole('link', { name: 'Planner', exact: true }).click()
  await page.getByRole('link', { name: 'Research', exact: true }).click()
  await expect(line(page, 'Last tram leaves at 23:40 sharp')).toBeVisible()
})

test('hovering a line promotes it to a day, and the badge follows the card', async ({ page }) => {
  const tram = line(page, 'Last tram')
  await expect(tram.getByRole('button', { name: 'Promote' })).toBeHidden()
  await tram.hover()
  await tram.getByRole('button', { name: 'Promote' }).click()
  await expect(sheet(page).getByText('Last tram leaves at 23:40')).toBeVisible()
  await expect(sheet(page).getByLabel('Day').locator('option:checked')).toContainText('Mon') // the note's day
  await sheet(page).getByLabel('Day').selectOption({ index: 1 })
  await sheet(page).getByRole('button', { name: 'Evening' }).click()
  await expect(page.getByText(/^Scheduled for Tue /)).toBeVisible()
  await expect(tram).toContainText(/↗ Scheduled: Tue /)
  await expect(tram.getByRole('button', { name: 'Promote' })).toHaveCount(0)

  // The link stays with its line as the text around it changes.
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.type('First')
  await expect(tram).toContainText('↗ Scheduled')
  await saved(page)
  expect((await stored(page, 'Getting around')).promotions.map((p) => p.line).sort()).toEqual([2, 4])

  await goTo(page, 'Last tram')
  await toolbar(page).getByRole('button', { name: 'Open in Planner' }).click()
  const card = page.getByRole('row', { name: /^Tue / }).getByRole('listitem').filter({ hasText: 'Last tram' })
  await expect(card).toContainText('EveningLast tram leaves at 23:40')
  await card.hover()
  await card.getByRole('button', { name: 'Return to Backlog' }).click()
  await page.getByRole('link', { name: 'Research', exact: true }).click()
  await expect(tram).toContainText('↗ Backlog')
})

test('promoting to the Backlog can be undone', async ({ page }) => {
  await goTo(page, 'Check the train')
  await page.keyboard.press('Control+Enter')
  await sheet(page).getByRole('button', { name: 'Backlog To-Do' }).click()
  await expect(line(page, 'Check the train')).toContainText('↗ Backlog')
  await expect(text(page)).toBeFocused()
  await page.keyboard.type('!')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(line(page, 'Check the train')).not.toContainText('↗')
  await expect(line(page, 'Check the train timetable!')).toBeVisible()
  // And the line can be promoted again.
  await goTo(page, 'Check the train')
  await toolbar(page).getByRole('button', { name: 'Promote line' }).click()
  await sheet(page).getByRole('button', { name: 'Backlog Idea' }).click()
  await expect(line(page, 'Check the train')).toContainText('↗ Backlog')
  await page.getByRole('link', { name: 'Planner', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Backlog' }).getByRole('button', { name: /Edit title: Check the train/ })).toHaveCount(1)
})

test('removing a promoted line and undoing it keeps the badge', async ({ page }) => {
  await goTo(page, 'Arrange luggage')
  await expect(line(page, 'Arrange luggage')).toContainText('↗ Backlog')
  await page.keyboard.press('Shift+ArrowUp')
  await page.keyboard.press('Shift+End')
  await page.keyboard.press('Delete')
  await expect(line(page, 'Arrange luggage')).toHaveCount(0)
  await expect(page.locator('.note-badge')).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(line(page, 'Arrange luggage')).toContainText('↗ Backlog')
  // The next line never takes over the badge of one that is deleted whole.
  await goTo(page, 'Arrange luggage')
  await page.keyboard.press('Enter')
  await page.keyboard.type('After')
  await expect(line(page, 'After')).not.toContainText('↗')
})

test('notes are searched, filtered, tagged, pinned and deleted', async ({ page }) => {
  await page.getByLabel('Search research').fill('waterfall')
  await expect(notes(page).getByRole('listitem')).toHaveText([/Mossgate ideas/])
  await page.getByLabel('Search research').fill('')
  await page.getByRole('button', { name: 'PART 1: LARKSPUR' }).click()
  await expect(notes(page).getByRole('listitem')).toHaveText([/Getting around/])
  await page.getByRole('button', { name: 'Walks' }).click()
  await notes(page).getByRole('link', { name: /Mossgate ideas/ }).click()

  const note = page.getByRole('article', { name: 'Mossgate ideas' })
  const tag = note.getByLabel('New in Tags')
  await tag.fill('Rain')
  await tag.press('Enter')
  await tag.pressSequentially('Views')
  await tag.press('Enter')
  await expect(tag).toBeFocused()
  await expect(note.getByRole('button', { name: /^Remove tag/ })).toHaveCount(4)
  await note.getByRole('button', { name: 'Remove tag Rain' }).click()
  await expect(note.getByRole('button', { name: /^Remove tag/ })).toHaveCount(3)
  await note.getByRole('button', { name: 'Pin' }).click()
  await expect(note.getByRole('button', { name: 'Pin' })).toHaveAttribute('aria-pressed', 'true')

  await note.getByRole('button', { name: 'Delete note' }).click()
  await expect(notes(page).getByRole('listitem')).toHaveText([/Getting around/]) // its tag is gone, and the filter with it
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(notes(page).getByRole('listitem')).toHaveText([/Mossgate ideas/])
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await expect(notes(page).getByRole('listitem')).toHaveCount(2)
})

test('a screenshot pasted while typing joins the note and leaves the cursor alone', async ({ page }) => {
  await goTo(page, 'Last tram')
  const send = (kind: 'paste' | 'drop') =>
    page.evaluate((kind) => {
      const data = new DataTransfer()
      data.items.add(new File(['plain enough to be read as text'], `${kind}.pdf`, { type: 'application/pdf' }))
      const options = { bubbles: true, cancelable: true }
      document.activeElement!.dispatchEvent(
        kind === 'paste' ? new ClipboardEvent(kind, { ...options, clipboardData: data }) : new DragEvent(kind, { ...options, dataTransfer: data }),
      )
    }, kind)
  await send('paste')
  const note = page.getByRole('article', { name: 'Getting around' })
  await expect(note.getByRole('button', { name: 'View paste.pdf' })).toBeVisible()
  await expect(text(page)).toBeFocused()
  await page.keyboard.type('!')
  await send('drop')
  await expect(note.getByRole('button', { name: 'View drop.pdf' })).toBeVisible()
  await expect(line(page, 'Last tram leaves at 23:40!')).toBeVisible()
  await expect(text(page)).not.toContainText('plain enough')
})

test('the vault filters every screenshot and assigns the loose ones', async ({ page }) => {
  await page.getByRole('link', { name: /Screenshot Vault 3/ }).click()
  const tiles = page.getByRole('button', { name: /^View / })
  await expect(tiles).toHaveCount(3)
  const filter = (name: string) => page.getByRole('group', { name: 'Show' }).getByRole('button', { name })
  await filter('By Day').click()
  await expect(page.getByRole('region', { name: /^Mon .* Home → Larkspur/ }).getByRole('button', { name: 'View Tram map' })).toBeVisible()
  await expect(page.getByRole('region', { name: /^Tue / }).getByRole('button', { name: 'View Museum ticket' })).toBeVisible()
  await filter('Research').click()
  await page.getByRole('button', { name: 'Move Train timetable' }).click()
  const dialog = page.getByRole('dialog', { name: 'Move screenshot' })
  await dialog.getByLabel('Card, stay or note').selectOption('')
  await dialog.getByRole('button', { name: 'Move' }).click()
  await expect(page.getByText('No screenshots in your notes yet.')).toBeVisible()
  await filter('Unassigned 1').click()
  await page.getByRole('button', { name: 'Assign Train timetable' }).click()
  await dialog.getByLabel('Day', { exact: true }).selectOption({ index: 3 })
  await dialog.getByRole('button', { name: 'Move' }).click()
  await expect(page.getByText('Every screenshot has a place.')).toBeVisible()
  await filter('By Day').click()
  await tiles.first().click()
  await expect(page.getByRole('dialog', { name: 'Screenshot viewer' }).getByText('1 / 3')).toBeVisible()
})

test('two windows of the same note stay in step', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto(page.url())
  await expect(text(other)).toBeVisible()
  await goTo(page, 'Last tram')
  await page.keyboard.type(' sharp')
  await expect(line(other, 'Last tram leaves at 23:40 sharp')).toBeVisible()
  await goTo(other, 'Last tram')
  await other.keyboard.type('!')
  await expect(line(page, 'Last tram leaves at 23:40 sharp!')).toBeVisible()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('notes open from a list, Back returns to it, and everything is thumb-sized', async ({ page }) => {
    const controls = page.locator('a:visible, button:visible, select:visible, input:visible:not([type=checkbox]), .note-box:visible')
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await expect(page.getByRole('article')).toBeHidden()
    await thumbSized(controls)
    await fits()

    await notes(page).getByRole('link', { name: /Getting around/ }).tap()
    await expect(page.getByRole('article')).toBeVisible()
    await expect(notes(page)).toBeHidden()
    await thumbSized(controls)
    await fits()
    await page.getByRole('checkbox', { name: 'Done: Check the train timetable' }).tap()
    await expect(page.getByRole('checkbox', { name: 'Done: Check the train timetable' })).toBeChecked()
    await expect(text(page)).not.toBeFocused() // which would open the keyboard

    // The line tools stay above an open keyboard.
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { value: 440, configurable: true })
      visualViewport!.dispatchEvent(new Event('resize'))
    })
    const bottom = async () => {
      const box = (await toolbar(page).boundingBox())!
      return Math.round(box.y + box.height)
    }
    await expect.poll(bottom).toBe(440)
    await page.evaluate(() => {
      delete (visualViewport as { height?: number }).height
      visualViewport!.dispatchEvent(new Event('resize'))
    })

    await line(page, 'Last tram').tap()
    await toolbar(page).getByRole('button', { name: 'Promote line' }).tap()
    await thumbSized(sheet(page).locator('button:visible, select:visible'))
    await sheet(page).getByRole('button', { name: 'Supper / Night' }).tap()
    await expect(line(page, 'Last tram')).toContainText('↗ Scheduled: Mon')
    await fits()

    await page.goBack()
    await expect(notes(page)).toBeVisible()
    await page.getByRole('link', { name: /Screenshot Vault/ }).tap()
    await expect(page.getByRole('button', { name: 'View Tram map' })).toBeVisible()
    await thumbSized(controls)
    await fits()
  })
})
