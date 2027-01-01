import { test as base, expect, type BrowserContext, type Page } from '@playwright/test'
import { startPages } from './server'

/** A stand-in for Google: one Drive folder, which every device in a test shares. */
class FakeGoogle {
  files = new Map<string, { name: string; content: string }>()
  uploads = 0
  /** Every sign-in works unless this is set. */
  signInError: string | null = null

  handle(method: string, url: string, body: string) {
    const id = new URL(url).pathname.split('/files/')[1]
    if (method !== 'GET') {
      const boundary = body.slice(0, body.indexOf('\r\n'))
      const [meta, content] = body.split(boundary).slice(1, 3).map((part) => part.slice(part.indexOf('\r\n\r\n') + 4, -2))
      const key = id ?? `file-${this.files.size}`
      this.files.set(key, { name: JSON.parse(meta).name, content })
      this.uploads++
      return JSON.stringify({ id: key })
    }
    if (id) return this.files.get(id)!.content
    return JSON.stringify({ files: [...this.files].map(([key, { name }]) => ({ id: key, name })) })
  }

  trips(): { trip: { title: string } }[] {
    const index = [...this.files.values()].find(({ name }) => name === 'travel-planner-data.json')
    return index ? JSON.parse(index.content).tripJson.trips : []
  }
}

async function useGoogle(context: BrowserContext, google: FakeGoogle) {
  await context.exposeFunction('fakeDrive', (method: string, url: string, body: string) => google.handle(method, url, body))
  await context.exposeFunction('fakeSignIn', () => google.signInError)
  await context.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.google = { accounts: { oauth2: {
        initTokenClient: ({ client_id, callback, error_callback }) => ({ requestAccessToken: async () => {
          if (!client_id.endsWith('.apps.googleusercontent.com')) throw new Error('No client id')
          const type = await fakeSignIn()
          type ? error_callback({ type }) : callback({ access_token: 'token', expires_in: 3600 })
        } }),
        revoke() {},
      } } }`,
    }),
  )
  // Playwright cannot read the body of a Blob upload, so the requests are answered inside the page.
  await context.addInitScript(() => {
    const real = window.fetch
    window.fetch = async (input, init) => {
      const url = String(input)
      if (!url.startsWith('https://www.googleapis.com/')) return real(input, init)
      if (!navigator.onLine) throw new TypeError('Failed to fetch')
      const body = init?.body instanceof Blob ? await init.body.text() : ''
      return new Response(await (window as any).fakeDrive(init?.method ?? 'GET', url, body))
    }
  })
}

const test = base.extend<{ google: FakeGoogle; site: Awaited<ReturnType<typeof startPages>> }>({
  google: async ({ context }, use) => {
    const google = new FakeGoogle()
    await useGoogle(context, google)
    await use(google)
  },
  site: async ({}, use) => {
    const site = await startPages()
    await use(site)
    await site.stop()
  },
})
test.use({ viewport: { width: 1366, height: 768 } })

const pill = (page: Page, label: string) => page.getByRole('button', { name: `Google Drive: ${label}` })
async function open(page: Page, url: string) {
  await page.goto(url)
  await expect(page.getByText('Offline Ready ✓')).toBeVisible()
}
async function openDemo(page: Page) {
  await page.getByRole('button', { name: 'Demo Trip' }).click()
  await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
}
async function rename(page: Page, title: string, go = true) {
  if (go) await page.getByRole('link', { name: 'Planner', exact: true }).click()
  await page.getByRole('button', { name: 'Edit trip title' }).click()
  await page.getByRole('textbox', { name: 'Edit trip title' }).fill(title)
  await page.keyboard.press('Enter')
}

test('starts and works with no connection, without an error', async ({ page, site, google, context }) => {
  await open(page, site.url)
  await openDemo(page)
  await pill(page, 'Connect Drive').click()
  await expect(pill(page, 'Synced ✓')).toBeVisible()
  await site.stop()
  await context.setOffline(true)
  await expect(pill(page, 'Offline')).toBeVisible()

  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  const outside: string[] = []
  context.on('request', (request) => request.url().startsWith('https:') && outside.push(request.url()))
  await page.reload()
  expect(await page.evaluate(() => navigator.onLine)).toBe(false)
  await expect(page.getByText('Offline Ready ✓')).toBeVisible()
  await expect(pill(page, 'Offline')).toBeVisible()
  const uploads = google.uploads
  await rename(page, 'Renamed offline')
  await expect(page.getByRole('link', { name: 'Open trip: Renamed offline' })).toBeVisible()
  await page.waitForTimeout(4500)
  expect({ errors, outside, uploads: google.uploads }).toEqual({ errors: [], outside: [], uploads })

  await context.setOffline(false)
  await pill(page, 'Reconnect Drive').click()
  await expect(pill(page, 'Synced ✓')).toBeVisible()
  expect(google.trips()[0].trip.title).toBe('Renamed offline')
})

test('sends edits by itself a few seconds after the last one, and when back online', async ({ page, site, google, context }) => {
  await open(page, site.url)
  await openDemo(page)
  await pill(page, 'Connect Drive').click()
  await expect(pill(page, 'Synced ✓')).toBeVisible()
  await rename(page, 'Renamed')
  await expect(pill(page, 'Syncing...')).toBeVisible()
  expect(google.trips()[0].trip.title).toBe('Demo Trip')
  await expect(pill(page, 'Synced ✓')).toBeVisible({ timeout: 8000 })
  expect(google.trips()[0].trip.title).toBe('Renamed')

  await context.setOffline(true)
  await rename(page, 'Renamed again')
  await context.setOffline(false)
  await expect.poll(() => google.trips()[0].trip.title).toBe('Renamed again')
})

test('a second device gets the trips, and a conflict asks which copy to keep', async ({ page, site, google, browser }) => {
  await open(page, site.url)
  await openDemo(page)
  await pill(page, 'Connect Drive').click()
  await expect(pill(page, 'Synced ✓')).toBeVisible()

  const phone = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
  await useGoogle(phone, google)
  const other = await phone.newPage()
  await open(other, site.url)
  await pill(other, 'Connect Drive').tap()
  await other.getByRole('dialog').getByRole('button', { name: 'Connect Drive' }).tap()
  await other.getByRole('button', { name: /^Demo Trip 1|^Demo Trip.*changed/ }).tap()
  await expect(other.getByRole('main').locator('img')).toHaveCount(3)
  await expect(pill(other, 'Synced ✓')).toBeVisible()
  expect(await other.evaluate(() => document.documentElement.scrollWidth)).toBe(360)

  await rename(page, 'From the PC')
  await expect.poll(() => google.trips()[0].trip.title, { timeout: 8000 }).toBe('From the PC')
  await other.getByRole('link', { name: 'Planner', exact: true }).tap()
  await other.getByRole('button', { name: 'Edit trip and days' }).tap()
  await rename(other, 'From the phone', false)
  await other.getByRole('button', { name: 'Close' }).tap()
  const dialog = other.getByRole('dialog', { name: 'Trips changed here and in Drive' })
  await expect(dialog).toBeVisible({ timeout: 8000 })
  await expect(dialog.getByRole('button')).toHaveCount(2)

  // Put off: nothing changes, and it does not ask again until told to.
  await other.keyboard.press('Escape')
  await pill(other, 'Choose version').tap()
  await other.getByRole('dialog').getByRole('button', { name: 'Choose version' }).tap()
  const downloading = other.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Pull from Drive' }).tap()
  expect((await downloading).suggestedFilename()).toMatch(/^From-the-phone-.*\.trip\.json$/)
  await expect(other.getByRole('link', { name: 'Open trip: From the PC' })).toBeVisible()
  await expect(pill(other, 'Synced ✓')).toBeVisible()
  await phone.close()
})

test('a closed sign-in window leaves everything as it was', async ({ page, site, google }) => {
  google.signInError = 'popup_closed'
  await open(page, site.url)
  await pill(page, 'Connect Drive').click()
  await expect(pill(page, 'Connect Drive')).toBeVisible()
  google.signInError = 'popup_failed_to_open'
  await pill(page, 'Connect Drive').click()
  await expect(page.getByText('Google’s window was blocked')).toBeVisible()
  await expect(pill(page, 'Connect Drive')).toBeVisible()
})

test('disconnecting stops syncing and keeps the trips', async ({ page, site, google }) => {
  await open(page, site.url)
  await openDemo(page)
  await pill(page, 'Connect Drive').click()
  await pill(page, 'Synced ✓').click()
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(pill(page, 'Connect Drive')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Demo Trip' })).toBeVisible()
  expect(google.trips()).toHaveLength(1)
})
