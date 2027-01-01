import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { db } from '../db'
import { receiveShare } from './receiveShare'

function share(...files: File[]) {
  const form = new FormData()
  for (const file of files) form.append('screenshots', file)
  return form
}
const file = (name: string, type: string, body = name) => new File([body], name, { type })

beforeEach(() => db.sharedInbox.clear())

test('keeps every shared file, in order, with its contents', async () => {
  const stored = await receiveShare(share(file('a.png', 'image/png', 'AAA'), file('b.pdf', 'application/pdf')))
  const rows = await db.sharedInbox.orderBy('id').toArray()
  expect(stored).toBe(2)
  expect(rows.map((r) => [r.fileName, r.mimeType])).toEqual([
    ['a.png', 'image/png'],
    ['b.pdf', 'application/pdf'],
  ])
  expect(await rows[0].blob.text()).toBe('AAA')
})

test('skips unsupported and empty files but keeps the rest', async () => {
  const stored = await receiveShare(
    share(file('x.txt', 'text/plain'), file('empty.png', 'image/png', ''), file('ok.jpg', 'image/jpeg')),
  )
  expect(stored).toBe(1)
  expect((await db.sharedInbox.toArray()).map((r) => r.fileName)).toEqual(['ok.jpg'])
})

test('a second share adds to the first', async () => {
  await receiveShare(share(file('a.png', 'image/png')))
  await receiveShare(share(file('a.png', 'image/png')))
  expect(await db.sharedInbox.count()).toBe(2)
})
