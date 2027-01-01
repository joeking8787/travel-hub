import { test as base, expect, type Page } from '@playwright/test'
import { startPages } from './server'

const test = base.extend<{ site: Awaited<ReturnType<typeof startPages>> }>({
  site: async ({}, use) => {
    const site = await startPages()
    await use(site)
    await site.stop()
  },
})

async function openAndCache(page: Page, url: string) {
  await page.goto(url)
  await expect(page.getByText('Offline Ready ✓')).toBeVisible()
}

/** Submits the same multipart POST that Android's share sheet sends. */
async function share(page: Page, files: { name: string; type: string }[]) {
  await page.evaluate((files) => {
    const form = document.createElement('form')
    form.method = 'POST'
    form.enctype = 'multipart/form-data'
    form.action = './share-target'
    const input = document.createElement('input')
    input.type = 'file'
    input.name = 'screenshots'
    input.multiple = true
    const transfer = new DataTransfer()
    for (const { name, type } of files) transfer.items.add(new File(['data'], name, { type }))
    input.files = transfer.files
    form.append(input)
    document.body.append(form)
    form.submit()
  }, files)
}

test('works with the site down, including opening a page directly', async ({ page, site, context }) => {
  await openAndCache(page, site.url)
  await site.stop()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Where to next?' })).toBeVisible()
  await expect(page.getByText('Offline Ready ✓')).toBeVisible()

  const fresh = await context.newPage()
  await fresh.goto(`${site.url}#/calendar`)
  await expect(fresh.getByRole('heading', { name: 'Calendar' })).toBeVisible()
})

test('only ever contacts its own site', async ({ page, site, context }) => {
  const outside: string[] = []
  context.on('request', (request) => {
    if (!request.url().startsWith(site.url) && !request.url().startsWith('blob:')) outside.push(request.url())
  })
  await openAndCache(page, site.url)
  for (const name of ['Research', 'Planner', 'Calendar']) {
    await page.getByRole('link', { name, exact: true }).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  expect(outside).toEqual([])
})

test('receives shared files while offline and keeps them', async ({ page, site }) => {
  await openAndCache(page, site.url)
  await site.stop()
  await share(page, [
    { name: 'map.png', type: 'image/png' },
    { name: 'ticket.pdf', type: 'application/pdf' },
  ])
  await expect(page.getByRole('heading', { name: 'Shared files' })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await page.reload()
  await expect(page.getByText('map.png')).toBeVisible()
  await expect(page.getByText('ticket.pdf')).toBeVisible()
})

test('explains a share with nothing usable in it', async ({ page, site }) => {
  await openAndCache(page, site.url)
  await share(page, [{ name: 'notes.txt', type: 'text/plain' }])
  await expect(page.getByRole('alert')).toContainText('Only images and PDFs')
})

test('explains a share that could not be saved', async ({ page, site, context }) => {
  await openAndCache(page, site.url)
  const [worker] = context.serviceWorkers()
  await worker.evaluate(() => {
    IDBObjectStore.prototype.add = IDBObjectStore.prototype.put = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await share(page, [{ name: 'map.png', type: 'image/png' }])
  await expect(page.getByRole('alert')).toContainText('couldn’t be saved')
})

test('is installable and registers as a share target', async ({ page, site }) => {
  await page.goto(site.url)
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifestUrl = new URL(href!, site.url).href
  const manifest = await (await page.request.get(manifestUrl)).json()
  // The id must name this app's own folder, or other apps on the same site install over it.
  expect(new URL(manifest.id, manifestUrl).href).toBe(site.url)
  expect(new URL(manifest.start_url, manifestUrl).href).toBe(site.url)
  expect(new URL(manifest.scope, manifestUrl).href).toBe(site.url)
  expect(new URL(manifest.share_target.action, manifestUrl).href).toBe(`${site.url}share-target`)
  for (const icon of manifest.icons) {
    expect((await page.request.get(new URL(icon.src, manifestUrl).href)).ok()).toBe(true)
  }
  const cdp = await page.context().newCDPSession(page)
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  // Test contexts are always incognito, which is the one thing that blocks installing here.
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([])
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('controls are thumb-sized and nothing overflows', async ({ page, site }) => {
    await openAndCache(page, site.url)
    await share(page, [{ name: `${'long-name-'.repeat(12)}.png`, type: 'image/png' }])
    await expect(page.getByRole('listitem')).toBeVisible()
    for (const hash of ['#/shared', '#/']) {
      await page.goto(site.url + hash)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      for (const control of await page.locator('a:visible, button:visible').all()) {
        const box = (await control.boundingBox())!
        expect(Math.min(box.width, box.height), await control.innerText()).toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    await page.getByRole('link', { name: 'Planner', exact: true }).tap()
    await expect(page.getByRole('heading', { name: 'Planner', exact: true })).toBeVisible()
  })
})
