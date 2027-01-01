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

const openDemo = async (page: Page) => {
  await page.getByRole('button', { name: 'Demo Trip' }).click()
  await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
}
const goHome = (page: Page) => page.getByRole('link', { name: 'all trips' }).click()

async function expectImages(page: Page, count: number) {
  const images = page.getByRole('main').locator('img')
  await expect(images).toHaveCount(count)
  for (const image of await images.all()) {
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  }
}

async function exportBackup(page: Page, button: string) {
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: button }).click()
  const download = await downloading
  const chunks: Buffer[] = []
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer)
  return { name: download.suggestedFilename(), mimeType: '', buffer: Buffer.concat(chunks) }
}
const importFile = (page: Page, file: { name: string; mimeType: string; buffer: Buffer }) =>
  page.getByLabel('Trip backup file').setInputFiles(file)

test('creates a trip with dates and keeps it open after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Plan a new trip' }).click()
  await page.getByRole('button', { name: 'Create trip' }).click()
  await expect(page.getByRole('alert')).toContainText('title')
  await page.getByLabel('Title').fill('Island week')
  await page.getByLabel('Start date').fill('2027-05-03')
  await page.getByLabel('End date').fill('2027-05-01')
  await page.getByLabel('End date').press('Enter')
  await expect(page.getByRole('alert')).toContainText('before the start')
  await page.getByLabel('End date').fill('2027-05-05')
  await page.getByRole('button', { name: 'Create trip' }).click()
  await expect(page.getByRole('heading', { name: 'Mon 3 May' })).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: 'Open trip: Island week' }).click()
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(3)
  await expect(page.getByRole('link', { name: 'Open trip: Island week' })).toBeVisible()
})

test('a full backup moves a trip to another device', async ({ page, browser }) => {
  await openDemo(page)
  await expectImages(page, 3)
  await expect(page.getByText('Last backup: never')).toBeVisible()
  const file = await exportBackup(page, 'Full backup')
  expect(file.name).toMatch(/\.tripbundle\.zip$/)
  await expect(page.getByText('Last backup: never')).toBeHidden()

  const site = await startPages()
  const other = await (await browser.newContext()).newPage()
  await other.goto(site.url)
  await importFile(other, file)
  await expect(other.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
  await expect(other.getByText('Clockwork Museum')).toBeVisible()
  await expectImages(other, 3)
  await other.context().close()
  await site.stop()
})

test('importing a trip that is already here asks what to do', async ({ page }) => {
  await openDemo(page)
  const file = await exportBackup(page, 'Text only')
  await goHome(page)
  const dialog = page.getByRole('dialog')

  await importFile(page, file)
  await expect(dialog).toContainText('already on this device')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  await importFile(page, file)
  await dialog.getByRole('button', { name: 'Import as New' }).click()
  await expect(page.getByRole('heading', { name: 'Demo Trip (copy)' })).toBeVisible()
  await expectImages(page, 0)
  await goHome(page)

  await importFile(page, file)
  await dialog.getByRole('button', { name: 'Replace Existing' }).click()
  await expect(dialog).toContainText('can’t be undone')
  await dialog.getByRole('button', { name: 'Replace trip' }).click()
  await expect(page.getByRole('heading', { name: 'Demo Trip', exact: true })).toBeVisible()
  await page.reload()
  await expectImages(page, 3)
  await goHome(page)
  await expect(page.getByRole('button', { name: /^View itinerary/ })).toHaveCount(2)
})

test('explains a file that is not a backup', async ({ page }) => {
  await importFile(page, { name: 'notes.zip', mimeType: 'application/zip', buffer: Buffer.from('hello') })
  await expect(page.getByRole('alert')).toContainText('isn’t a Travel Planner trip file')
})

test('deletes at once and can undo, images included', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('button', { name: 'Delete trip' }).click()
  await expect(page.getByRole('heading', { name: 'Where to next?' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Demo Trip', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
  await page.reload()
  await expectImages(page, 3)

  await page.getByRole('button', { name: 'Delete trip' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden({ timeout: 7000 })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Where to next?' })).toBeVisible()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('controls are thumb-sized and a long title does not overflow', async ({ page }) => {
    const check = async () => {
      await expect(page.getByRole('heading').first()).toBeVisible()
      for (const control of await page.locator('a:visible, button:visible, input:visible').all()) {
        const box = (await control.boundingBox())!
        expect(Math.min(box.width, box.height), await control.innerText()).toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    await openDemo(page)
    await check()
    await goHome(page)
    await page.getByRole('button', { name: 'New Trip' }).tap()
    await expect(page.getByRole('heading', { name: 'New trip' })).toBeVisible()
    await check()
    await page.getByLabel('Title').fill('Averylongtitle'.repeat(8))
    await page.getByRole('button', { name: 'Create trip' }).tap()
    await page.getByRole('link', { name: 'Open trip:' }).tap()
    await expect(page.getByRole('button', { name: 'Delete trip' })).toBeVisible()
    await check()
    const file = await exportBackup(page, 'Text only')
    await page.getByRole('link', { name: 'Research' }).tap()
    await expect(page.getByRole('button', { name: 'New Research Note' })).toBeVisible()
    await check()
    await goHome(page)
    await importFile(page, file)
    await expect(page.getByRole('dialog')).toBeVisible()
    await check()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: /^Averylongtitle/ }).tap()
    await page.getByRole('button', { name: 'Delete trip' }).tap()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    await check()
  })
})
