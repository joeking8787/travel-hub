import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { startPages } from './server'

const test = base.extend<{ page: Page }>({
  // Every test here runs in the demo trip with the site taken down.
  page: async ({ page }, use) => {
    const site = await startPages()
    await page.goto(site.url)
    await expect(page.getByText('Offline Ready ✓')).toBeVisible()
    await site.stop()
    await page.getByRole('button', { name: 'Demo Trip' }).click()
    await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
    await use(page)
  },
})

interface Sample {
  name?: string
  type?: string
  width?: number
  height?: number
  /** Raw contents, in place of a drawn image. */
  data?: string
}

/** Pastes or drops a generated file, the way the browser reports one from the clipboard or File Explorer. */
async function send(page: Page, kind: 'paste' | 'drop', sample: Sample = {}, on?: Locator, text?: string) {
  const transfer = await page.evaluateHandle(
    async ({ name = 'image.png', type = 'image/png', width = 900, height = 600, data, text }) => {
      let content: Blob | string = data ?? ''
      if (data === undefined) {
        const canvas = new OffscreenCanvas(width, height)
        const context = canvas.getContext('2d')!
        context.fillStyle = '#0284c7'
        context.fillRect(0, 0, width, height)
        content = await canvas.convertToBlob({ type })
      }
      const transfer = new DataTransfer()
      transfer.items.add(new File([content], name, { type }))
      if (text) transfer.setData('text/plain', text)
      return transfer
    },
    { ...sample, text },
  )
  const target = on ?? page.locator('h1')
  if (kind === 'drop') {
    await target.dispatchEvent('dragover', { dataTransfer: transfer })
    await target.dispatchEvent('drop', { dataTransfer: transfer })
    return true
  }
  return page.evaluate((clipboardData) => {
    const event = new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })
    return !(document.activeElement ?? document.body).dispatchEvent(event)
  }, transfer)
}

const item = (page: Page, kind: string, text: string) =>
  page.locator(`[data-capture^="${kind}:"]`).filter({ hasText: text }).first()
const thumbs = (within: Locator) => within.getByRole('button', { name: /^View / })
const viewer = (page: Page) => page.getByRole('dialog', { name: 'Screenshot viewer' })

const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ fileName: string; caption: string; size: number; thumbnailWidth: number | null }[]>((resolve) => {
        const open = indexedDB.open('travel-hub')
        open.onsuccess = () => {
          const all = open.result.transaction('attachments').objectStore('attachments').getAll()
          all.onsuccess = async () => {
            open.result.close()
            resolve(
              await Promise.all(
                all.result
                  .filter((row) => !row.id.startsWith('demo'))
                  .map(async (row) => ({
                    fileName: row.fileName,
                    caption: row.caption,
                    size: row.blob.size,
                    thumbnailWidth: row.thumbnailBlob && (await createImageBitmap(row.thumbnailBlob)).width,
                  })),
              ),
            )
          }
        }
      }),
  )

test('pasting over a card attaches to it, with Undo and Change', async ({ page }) => {
  const market = item(page, 'CARD', 'Harbour Market')
  await market.hover()
  await send(page, 'paste')
  await expect(thumbs(market)).toHaveCount(1)
  await expect(page.getByText(/Attached to Tue .* • Harbour Market/)).toBeVisible()
  const [saved] = await stored(page)
  expect(saved.fileName).toMatch(/^Screenshot \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.png$/)
  expect(saved.thumbnailWidth).toBe(300)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(thumbs(market)).toHaveCount(0)

  await market.hover()
  await send(page, 'paste')
  await page.getByRole('button', { name: 'Change' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Card, stay or note').locator('option:checked')).toHaveText('Harbour Market')
  await dialog.getByLabel('Card, stay or note').selectOption({ label: 'Paper Crane Hotel' })
  await dialog.getByRole('button', { name: 'Move' }).click()
  await expect(thumbs(item(page, 'STAY', 'Paper Crane Hotel'))).toHaveCount(1)
  await expect(thumbs(market)).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(thumbs(market)).toHaveCount(1)
})

test('pasting elsewhere asks where, and Enter saves', async ({ page }) => {
  await page.mouse.move(2, 300)
  await send(page, 'paste')
  const dialog = page.getByRole('dialog', { name: 'Save screenshot' })
  await expect(dialog.getByLabel('Caption')).toBeFocused()
  await expect(dialog.getByLabel('Day', { exact: true }).locator('option:checked')).toContainText('Mon')
  await send(page, 'paste') // a second one joins the first
  await expect(page.getByRole('dialog', { name: 'Save 2 files' })).toBeVisible()
  await page.keyboard.type('Exit B2')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(item(page, 'DAY', 'Mon').getByRole('button', { name: 'View Exit B2' })).toHaveCount(2)
  await page.reload()
  await expect(item(page, 'DAY', 'Mon').getByRole('button', { name: 'View Exit B2' })).toHaveCount(2)
})

test('text pasted from Word into a field stays text', async ({ page }) => {
  await page.getByRole('button', { name: 'View Tram map' }).click()
  await page.getByLabel('Caption').focus()
  expect(await send(page, 'paste', {}, undefined, 'hello')).toBe(false)
  await page.waitForTimeout(200)
  expect(await stored(page)).toEqual([])
  await expect(page.getByRole('dialog')).toHaveCount(1)
})

test('dropping attaches to the item under it, or asks', async ({ page }) => {
  const note = item(page, 'RESEARCH', 'Mossgate ideas')
  await send(page, 'drop', { name: 'plan.pdf', type: 'application/pdf', data: '%PDF-1.4' }, note)
  await expect(thumbs(note)).toHaveCount(1)
  await send(page, 'drop', { name: 'cat.png' })
  await page.getByRole('dialog').getByLabel('Day', { exact: true }).selectOption('')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Unassigned screenshots' })).toBeVisible()
  await send(page, 'drop', { name: 'a.txt', type: 'text/plain', data: 'x' }, note)
  await expect(page.getByText('Only images and PDFs')).toBeVisible()
  await expect(thumbs(note)).toHaveCount(1)
})

test('the camera button takes several files, and a broken image is kept', async ({ page }) => {
  const stay = item(page, 'STAY', 'Paper Crane Hotel')
  const choosing = page.waitForEvent('filechooser')
  await stay.getByRole('button', { name: 'Add screenshot to' }).click()
  const chooser = await choosing
  expect(chooser.isMultiple()).toBe(true)
  await chooser.setFiles([
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') },
    { name: 'ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
  ])
  await expect(thumbs(stay)).toHaveCount(2)
  await expect(stay.locator('img')).toHaveCount(0)
  await stay.getByRole('button', { name: 'View broken.png' }).click()
  await expect(viewer(page).getByRole('link', { name: 'Save a copy' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(viewer(page).getByRole('link', { name: 'Open PDF' })).toBeVisible()
})

test('the viewer zooms, steps, captions, moves and deletes', async ({ page }) => {
  const market = item(page, 'CARD', 'Harbour Market')
  await market.hover()
  for (const [index, height] of [600, 12000].entries()) {
    await send(page, 'paste', { name: `${index}.png`, height })
    await expect(thumbs(market)).toHaveCount(index + 1)
  }
  await thumbs(market).first().click()
  const image = viewer(page).getByRole('img')
  const width = async () => (await image.boundingBox())!.width
  await expect.poll(width).toBeGreaterThan(100)
  const fitted = await width()
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -500)
  await expect.poll(width).toBeGreaterThan(fitted * 2)
  const before = (await image.boundingBox())!.x
  await page.mouse.down()
  await page.mouse.move(700, 360)
  await page.mouse.up()
  expect((await image.boundingBox())!.x).toBeCloseTo(before + 60, 0)
  await page.keyboard.press('0')
  await expect.poll(width).toBeCloseTo(fitted, 0)

  // A very tall screenshot can be enlarged past its real 900px width.
  await page.keyboard.press('ArrowRight')
  await expect(viewer(page)).toContainText('2 / 2')
  for (let i = 0; i < 15; i++) await viewer(page).getByRole('button', { name: 'Zoom in' }).click()
  expect(await width()).toBeGreaterThan(900)

  await viewer(page).getByLabel('Caption').fill('Opening hours')
  await page.keyboard.press('ArrowLeft') // moves the text cursor, not the viewer
  await expect(viewer(page)).toContainText('2 / 2')
  await expect.poll(async () => (await stored(page)).map((row) => row.caption).sort()).toEqual(['', 'Opening hours'])

  await viewer(page).getByRole('button', { name: 'Delete' }).click()
  await expect(viewer(page).getByText('0.png', { exact: true })).toBeVisible()
  await viewer(page).getByRole('button', { name: 'Undo' }).click()
  await expect(viewer(page)).toContainText('1 / 2')

  await viewer(page).getByRole('button', { name: 'Move' }).click()
  const assign = page.getByRole('dialog', { name: 'Move screenshot' })
  await assign.getByLabel('Card, stay or note').selectOption('')
  await assign.getByRole('button', { name: 'Move' }).click()
  await expect(viewer(page).getByText(/Moved to Tue/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer(page)).toBeHidden()
  await expect(thumbs(market)).toHaveCount(1)
  await expect(market.getByRole('button', { name: 'View Opening hours' })).toBeVisible()

  await thumbs(market).click()
  await viewer(page).getByRole('button', { name: 'Delete' }).click()
  await expect(viewer(page)).toBeHidden()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(thumbs(market)).toHaveCount(1)
})

async function share(page: Page, names: string[]) {
  await page.evaluate((names) => {
    const form = document.createElement('form')
    Object.assign(form, { method: 'POST', enctype: 'multipart/form-data', action: './share-target' })
    const input = Object.assign(document.createElement('input'), { type: 'file', name: 'screenshots', multiple: true })
    const transfer = new DataTransfer()
    for (const name of names) transfer.items.add(new File(['data'], name, { type: 'image/png' }))
    input.files = transfer.files
    form.append(input)
    document.body.append(form)
    form.submit()
  }, names)
}

test('shared files open the save window and leave the inbox only once saved', async ({ page }) => {
  await share(page, ['a.png', 'b.png'])
  const dialog = page.getByRole('dialog', { name: 'Assign shared 2 files' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
  await page.reload()
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
  await expect(dialog).toBeHidden()

  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name !== 'attachments') return add.apply(this, args)
      IDBObjectStore.prototype.add = add
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await page.getByRole('button', { name: 'Add a.png' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toContainText('couldn’t be saved')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
})

test('pasting with no trip open says what to do', async ({ page }) => {
  await page.getByRole('button', { name: 'Delete trip' }).click()
  await expect(page.getByRole('heading', { name: 'Where to next?' })).toBeVisible()
  await send(page, 'paste')
  await expect(page.getByText('Open a trip first')).toBeVisible()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('controls are thumb-sized, nothing overflows, and pinching zooms', async ({ page }) => {
    const check = async (within: Page | Locator) => {
      for (const control of await within.locator('a:visible, button:visible, input:visible, select:visible').all()) {
        const box = (await control.boundingBox())!
        expect(Math.min(box.width, box.height), await control.innerText()).toBeGreaterThanOrEqual(44)
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(360)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    await check(page)
    const choosing = page.waitForEvent('filechooser')
    await page.getByRole('navigation').getByRole('button', { name: 'Add screenshot' }).tap()
    await (await choosing).setFiles({
      name: `${'long-name-'.repeat(12)}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4'),
    })
    await expect(page.getByRole('dialog')).toBeVisible()
    await check(page.getByRole('dialog'))
    await page.getByRole('button', { name: 'Save' }).tap()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    await check(page)

    await page.getByRole('button', { name: 'View Tram map' }).tap()
    await expect(viewer(page).getByRole('img')).toBeVisible()
    await check(viewer(page))
    const image = viewer(page).getByRole('img')
    const width = async () => (await image.boundingBox())!.width
    await expect.poll(width).toBeGreaterThan(100)
    const fitted = await width()
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', gap?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: gap ? [{ x: 180 - gap, y: 350, id: 0 }, { x: 180 + gap, y: 350, id: 1 }] : [],
      })
    await touch('touchStart', 30)
    for (const gap of [45, 60, 75, 90]) await touch('touchMove', gap)
    await touch('touchEnd')
    await expect.poll(async () => Math.round(((await width()) / fitted) * 10) / 10).toBe(3)
  })
})
