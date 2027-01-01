import { test as base, expect, type Page } from '@playwright/test'
import { startPages } from './server'

interface Print {
  title: string
  images: number
  loaded: number
}

const test = base.extend<{ page: Page }>({
  // Every test here runs in the demo trip with the site taken down, and records prints instead of opening the window.
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      const prints: Print[] = []
      Object.assign(window, { prints })
      window.print = () => {
        const images = [...document.querySelectorAll<HTMLImageElement>('[data-print] img')]
        prints.push({
          title: document.title,
          images: images.length,
          loaded: images.filter((image) => image.complete && image.naturalWidth > 0).length,
        })
      }
    })
    const site = await startPages()
    await page.goto(site.url)
    await expect(page.getByText('Offline Ready ✓')).toBeVisible()
    await site.stop()
    await page.getByRole('button', { name: 'Demo Trip' }).click()
    await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
    await use(page)
  },
})

const prints = (page: Page) => page.evaluate(() => (window as unknown as { prints: Print[] }).prints)
const paper = (page: Page) => page.locator('[data-print]')

test('prints the full itinerary with its pictures from any page', async ({ page }) => {
  await page.getByRole('link', { name: 'Research', exact: true }).click()
  await page.getByRole('button', { name: 'Print itinerary' }).click()
  await expect.poll(() => prints(page)).toEqual([{ title: 'Demo Trip', images: 2, loaded: 2 }])
  await expect(paper(page)).toBeHidden() // there is no preview on screen

  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('#root')).toBeHidden()
  await expect(paper(page).getByText(/5 Days • Home → Larkspur → Mossgate → Home/)).toBeVisible()
  await expect(paper(page).getByRole('heading', { level: 2 })).toHaveText([/PART 1: LARKSPUR/, /PART 2: MOSSGATE/])
  await expect(paper(page).getByRole('article')).toHaveCount(5)
  const [monday, tuesday] = [paper(page).getByRole('article').nth(0), paper(page).getByRole('article').nth(1)]
  await expect(monday).toContainText('breakfast included')
  await expect(monday).toContainText('08:05 Flight ZZ 101 to Larkspur (Booked)')
  await expect(tuesday).toContainText('STAY: Paper Crane Hotel')
  await expect(tuesday).not.toContainText('breakfast included')
  await expect(tuesday).toContainText('☐ Print museum tickets')
  await expect(tuesday.getByText('Museum ticket', { exact: true })).toBeVisible()
  await expect(paper(page).getByText('Salt bread bakery')).toHaveCount(0) // still in the Backlog

  // Goes away as soon as the app is used again.
  await page.emulateMedia({ media: null })
  await page.getByRole('link', { name: 'Planner', exact: true }).click()
  await expect(paper(page)).toHaveCount(0)
  await expect(page).toHaveTitle('Travel Planner')
})

test('Ctrl+P prints the itinerary, with what is still being typed', async ({ page }) => {
  await page.getByRole('link', { name: 'Planner', exact: true }).click()
  await page.getByRole('button', { name: 'Edit title: Dumplings at Lantern Lane' }).click()
  await page.getByRole('textbox', { name: 'Edit title: Dumplings' }).fill('Soup at Lantern Lane')
  await page.keyboard.press('Control+p')
  await expect.poll(async () => (await prints(page)).length).toBe(1)
  await expect(paper(page)).toContainText('Soup at Lantern Lane')
  await page.keyboard.press('Control+p')
  await expect.poll(async () => (await prints(page)).length).toBe(2)
})

test('prints over an open window, and a PDF or broken image by name', async ({ page }) => {
  await page.getByRole('link', { name: 'Calendar', exact: true }).click()
  await page.getByRole('region', { name: /^Week of/ }).getByRole('button', { name: /^Mon / }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('dialog').getByRole('button', { name: /^Add screenshot to Mon / }).click()
  await (await chooser).setFiles([
    { name: 'ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') },
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('x') },
  ])
  await expect(page.getByRole('dialog').getByRole('button', { name: 'View broken.png' })).toBeVisible()
  await page.keyboard.press('Control+p')
  await expect.poll(async () => (await prints(page)).map(({ images, loaded }) => [images, loaded])).toEqual([[2, 2]])
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(paper(page).getByText('📄 ticket.pdf')).toBeVisible()
  await expect(paper(page).getByText('📄 broken.png')).toBeVisible()
})

test('a day is never split across pages', async ({ page }) => {
  await page.getByRole('button', { name: 'Print itinerary' }).click()
  await expect.poll(async () => (await prints(page)).length).toBe(1)
  await page.emulateMedia({ media: 'print' })
  for (const day of await paper(page).getByRole('article').all()) await expect(day).toHaveCSS('break-inside', 'avoid')
  expect((await page.pdf({ format: 'A4' })).length).toBeGreaterThan(1000)
})

test('there is nothing to print without a trip', async ({ page }) => {
  await page.getByRole('button', { name: 'Delete trip' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print itinerary' })).toHaveCount(0)
})
