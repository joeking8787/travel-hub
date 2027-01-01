import 'fake-indexeddb/auto'
import { beforeEach, expect, test, vi } from 'vitest'
import { db } from '../db'
import { signOutDrive, syncWithGoogleDrive, type SyncAdapters } from '../services/googleDriveSync'
import { recordBackup } from '../trips/backup'
import { addDemoTrip } from '../trips/demoTrip'
import { updateItem, updateTrip } from '../trips/planStore'
import { deleteTrip, readAllTrips } from '../trips/tripStore'
import { createAdapters, saveReplaced, type Version } from './adapters'
import { watchEdits } from './edits'
import { forgetDrive, lastSyncedAt, markPending, pendingSync } from './syncState'

watchEdits(markPending)

/** The app's folder in Drive. */
let files: Map<string, { name: string; content: string }>
let nextId = 0
/** Runs when a file is downloaded, to act in the middle of a sync. */
let onDownload: (name: string) => Promise<void>

async function fakeDrive(input: string, init: RequestInit = {}): Promise<Response> {
  const url = new URL(input)
  const id = url.pathname.split('/files/')[1]
  if (init.method === 'POST' || init.method === 'PATCH') {
    const [, meta, content] = (await (init.body as Blob).text()).split(/\r\n\r\n|\r\n--/).filter((_, i) => i !== 2)
    const key = id ?? `file-${nextId++}`
    files.set(key, { name: JSON.parse(meta).name, content })
    return Response.json({ id: key })
  }
  if (id) {
    const file = files.get(id)!
    await onDownload(file.name)
    return new Response(file.content)
  }
  return Response.json({ files: [...files].map(([key, { name }]) => ({ id: key, name })) })
}

const index = () => JSON.parse([...files.values()].find(({ name }) => name === 'travel-planner-data.json')!.content)
const titles = async () => (await db.trips.toArray()).map(({ title }) => title)
const rename = (title: string) => updateTrip(demo, { title })

let demo: string
let choice: Version | 'cancel'
let conflicts: number
let adapters: SyncAdapters
const sync = () => syncWithGoogleDrive('client', adapters)

/** Runs something as another device that shares the same Drive, then comes back to this one. */
async function elsewhere(work: () => Promise<unknown>) {
  const keys = ['lastSyncedAt', 'pendingSync', 'indexFileId'].map((key) => `travel-hub.drive.${key}`)
  const rows = await Promise.all(db.tables.map((table) => table.toArray()))
  const saved = keys.map((key) => localStorage.getItem(key))
  await wipe()
  await work()
  await wipe()
  for (const [at, table] of db.tables.entries()) await table.bulkAdd(rows[at])
  keys.forEach((key, at) => (saved[at] === null ? localStorage.removeItem(key) : localStorage.setItem(key, saved[at])))
}
async function wipe() {
  for (const table of db.tables) await table.clear()
  forgetDrive()
}

beforeEach(async () => {
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: ({ callback }: any) => ({ requestAccessToken: () => callback({ access_token: 't', expires_in: 3600 }) }),
          revoke: () => {},
        },
      },
    },
  })
  vi.stubGlobal('fetch', fakeDrive)
  files = new Map()
  onDownload = async () => {}
  choice = 'cancel'
  conflicts = 0
  adapters = createAdapters(async () => (conflicts++, choice))
  await wipe()
  demo = await addDemoTrip()
})

test('the first sync sends every trip, and its screenshots apart from the text', async () => {
  const [{ attachments, cards }] = await readAllTrips()
  expect((await sync()).status).toBe('synced')
  expect(index().tripJson.trips[0].cards).toHaveLength(cards.length)
  expect(index().attachmentRefs).toHaveLength(attachments.length)
  expect(index().tripJson.trips[0].trip).not.toHaveProperty('lastBackup')
  expect([...files.values()].map(({ name }) => name).sort()).toEqual(
    [...attachments.map(({ id }) => `att_${id}`), 'travel-planner-data.json'].sort(),
  )
  expect(pendingSync()).toBeNull()
})

test('a new device gets everything, without a question', async () => {
  const before = (await readAllTrips())[0]
  await sync()
  await wipe()
  await sync()
  const after = (await readAllTrips())[0]
  expect(conflicts).toBe(0)
  const plain = ({ trip, attachments, ...rows }: typeof before) => ({
    ...rows, trip: { ...trip, lastBackup: null }, attachments: attachments.map(({ blob: _, thumbnailBlob: _t, ...row }) => row),
  })
  expect(plain(after)).toEqual(plain(before))
  expect(after.attachments[0].blob.type).toBe(before.attachments[0].mimeType)
  expect(await after.attachments[0].blob.text()).toBe(await before.attachments[0].blob.text())
  expect(pendingSync()).toBeNull()
})

test('edits and deletions travel both ways', async () => {
  await sync()
  await elsewhere(async () => {
    await sync()
    await rename('From the phone')
    await sync()
  })
  await sync()
  expect(await titles()).toEqual(['From the phone'])
  await deleteTrip(demo)
  await sync()
  expect(index().tripJson.trips).toEqual([])
  expect(conflicts).toBe(0)
})

test('pulling keeps the screenshots, previews and backup date already here', async () => {
  await sync()
  await elsewhere(async () => {
    await sync()
    await rename('From the phone')
    await sync()
  })
  await db.attachments.update('demo-attachment-1', { thumbnailBlob: new Blob(['tiny']) })
  await recordBackup(demo, 'FULL')
  forgetPending()
  const fetched: string[] = []
  onDownload = async (name) => void fetched.push(name)
  await sync()
  expect(fetched).toEqual(['travel-planner-data.json'])
  expect(await (await db.attachments.get('demo-attachment-1'))!.thumbnailBlob!.text()).toBe('tiny')
  expect((await db.trips.get(demo))!.lastBackup!.kind).toBe('FULL')
})
const forgetPending = () => localStorage.removeItem('travel-hub.drive.pendingSync')

test('recording a backup is not an edit', async () => {
  await sync()
  await recordBackup(demo, 'TEXT')
  expect(pendingSync()).toBeNull()
  await rename('Edited')
  expect(pendingSync()).toBeGreaterThan(lastSyncedAt())
})

async function bothEdited() {
  await sync()
  await elsewhere(async () => {
    await sync()
    await rename('From the phone')
    await sync()
  })
  await rename('From the PC')
}

test('putting a conflict off changes nothing', async () => {
  await bothEdited()
  expect((await sync()).status).toBe('conflict')
  expect(await titles()).toEqual(['From the PC'])
  expect(index().tripJson.trips[0].trip.title).toBe('From the phone')
  expect(pendingSync()).not.toBeNull()
})

test('keeping the local copy reaches devices that had a newer one', async () => {
  await sync()
  await rename('From the PC')
  await elsewhere(async () => {
    await sync()
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 3_600_000) // its clock runs ahead
    await rename('From the phone')
    vi.restoreAllMocks()
    await sync()
    const phone = lastSyncedAt()
    choice = 'push_local'
    await elsewhere(async () => {
      await addDemoTrip()
      await rename('From the PC')
      await sync()
    })
    expect(index().updatedAt).toBeGreaterThan(phone)
    await sync()
    expect(await titles()).toEqual(['From the PC'])
  })
})

test('pulling in a conflict replaces the local copy', async () => {
  await bothEdited()
  choice = 'pull_remote'
  await sync()
  expect(await titles()).toEqual(['From the phone'])
  expect(pendingSync()).toBeNull()
})

test('an edit made during a pull is not overwritten', async () => {
  await sync()
  await elsewhere(async () => {
    await sync()
    await rename('From the phone')
    await sync()
  })
  // The edit comes after the export, which is when a pull could lose it.
  const { exportLocalPayload } = adapters
  adapters.exportLocalPayload = async () => {
    const payload = await exportLocalPayload()
    await rename('Typed just now')
    return payload
  }
  await expect(sync()).rejects.toThrow()
  expect(await titles()).toEqual(['Typed just now'])
})

test('an edit made during a push waits for the next one', async () => {
  await sync()
  await rename('First')
  const { exportLocalPayload } = adapters
  adapters.exportLocalPayload = async () => {
    const payload = await exportLocalPayload()
    await rename('Second')
    return payload
  }
  await sync()
  expect(index().tripJson.trips[0].trip.title).toBe('First')
  expect(pendingSync()).toBeGreaterThan(lastSyncedAt())
  adapters.exportLocalPayload = exportLocalPayload
  await sync()
  expect(index().tripJson.trips[0].trip.title).toBe('Second')
  expect(conflicts).toBe(0)
})

test('a copy that is incomplete, damaged or from a newer app changes nothing', async () => {
  await sync()
  const good = new Map([...files].map(([key, file]) => [key, { ...file }]))
  const entry = () => [...files].find(([, { name }]) => name === 'travel-planner-data.json')!
  const broken: ((json: any) => void)[] = [
    (json) => json.tripJson.trips[0].attachments[0].id += '-unknown',
    (json) => delete json.tripJson.trips[0].cards[0].title,
    (json) => (json.tripJson = {}),
    (json) => (json.schemaVersion = 2),
  ]
  for (const damage of broken) {
    files = new Map([...good].map(([key, file]) => [key, { ...file }]))
    const json = index()
    json.updatedAt += 1000
    damage(json)
    entry()[1].content = JSON.stringify(json)
    await expect(sync()).rejects.toThrow()
    expect(await titles()).toEqual(['Demo Trip'])
  }
})

test('another Google account’s trips do not silently replace the ones here', async () => {
  await sync()
  const content = index()
  content.updatedAt += 1000
  files = new Map([['other-account', { name: 'travel-planner-data.json', content: JSON.stringify(content) }]])
  expect((await sync()).status).toBe('conflict')
})

test('a closed sign-in window ends the attempt', async () => {
  signOutDrive()
  window.google!.accounts!.oauth2!.initTokenClient = ({ error_callback }) => ({
    requestAccessToken: () => error_callback!({ type: 'popup_closed' }),
  })
  await expect(sync()).rejects.toThrow('popup_closed')
})

test('the copy that loses a conflict is downloaded, with screenshots that are nowhere else', async () => {
  const saved: string[] = []
  vi.stubGlobal('document', { createElement: () => ({ click() { saved.push(this.download) }, download: '', href: '' }) })
  await bothEdited()
  await saveReplaced('push_local', index())
  await saveReplaced('pull_remote', index())
  const [attachment] = await db.attachments.toArray()
  await db.attachments.add({ ...attachment, id: 'only-here' })
  await saveReplaced('pull_remote', index())
  expect(saved.map((name) => name.replace(/-\d.*?\./, '.'))).toEqual([
    'From-the-phone.trip.json', 'From-the-PC.trip.json', 'From-the-PC.tripbundle.zip',
  ])
})

test('an edit to a card counts', async () => {
  await sync()
  await updateItem('cards', 'demo-card-1', { title: 'Changed' })
  expect(pendingSync()).not.toBeNull()
})
