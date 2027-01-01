import { db, type SharedFile } from '../db'
import type { Attachment } from '../trips/model'
import { linksFor, targetOf, UNASSIGNED, type Target } from './target'
import { makeThumbnail } from './thumbnail'

const TABLES = [db.trips, db.days, db.cards, db.stays, db.researchNotes, db.attachments, db.sharedInbox]
const TARGET_TABLES = { DAY: db.days, CARD: db.cards, STAY: db.stays, RESEARCH: db.researchNotes }

const touch = (tripId: string) => db.trips.update(tripId, { updatedAt: Date.now() })

async function targetExists(tripId: string, target: Target): Promise<boolean> {
  if (!(await db.trips.get(tripId))) return false
  if (target.type === 'UNASSIGNED') return true
  return (await TARGET_TABLES[target.type].get(target.id))?.tripId === tripId
}

async function requireTarget(tripId: string, target: Target) {
  if (!(await targetExists(tripId, target))) throw new Error(`No ${target.type} ${target.id} in trip ${tripId}`)
}

interface NewFile {
  fileName: string
  blob: Blob
}

/**
 * Saves files to a trip, all or none. `sharedIds` are inbox files these came from: they leave the
 * inbox only if the save succeeds.
 */
export async function addAttachments(input: {
  tripId: string
  files: NewFile[]
  target: Target
  caption?: string
  sharedIds?: number[]
}): Promise<Attachment[]> {
  const { tripId, files, target, caption = '', sharedIds = [] } = input
  const createdAt = Date.now()
  const rows: Attachment[] = []
  for (const [index, { fileName, blob }] of files.entries()) {
    rows.push({
      id: crypto.randomUUID(),
      tripId,
      fileName,
      mimeType: blob.type,
      blob,
      thumbnailBlob: await makeThumbnail(blob),
      caption,
      ...linksFor(target),
      // Keeps files added together in the order they were given.
      createdAt: createdAt + index,
    })
  }
  await db.transaction('rw', TABLES, async () => {
    await requireTarget(tripId, target)
    await db.attachments.bulkAdd(rows)
    await db.sharedInbox.bulkDelete(sharedIds)
    await touch(tripId)
  })
  return rows
}

/** Reverses `addAttachments` for files that came from the inbox. */
export async function returnToInbox(ids: string[], files: SharedFile[]): Promise<void> {
  await db.transaction('rw', TABLES, async () => {
    await removeAttachments(ids)
    await db.sharedInbox.bulkPut(files)
  })
}

export async function moveAttachment(id: string, target: Target): Promise<void> {
  await db.transaction('rw', TABLES, async () => {
    const row = await db.attachments.get(id)
    if (!row) return
    await requireTarget(row.tripId, target)
    await db.attachments.update(id, linksFor(target))
    await touch(row.tripId)
  })
}

export async function setCaption(id: string, caption: string): Promise<void> {
  await db.transaction('rw', TABLES, async () => {
    const row = await db.attachments.get(id)
    if (!row) return
    await db.attachments.update(id, { caption })
    await touch(row.tripId)
  })
}

/** Deletes attachments and returns what was deleted, for `restoreAttachments`. */
export function removeAttachments(ids: string[]): Promise<Attachment[]> {
  return db.transaction('rw', TABLES, async () => {
    const rows = (await db.attachments.bulkGet(ids)).filter((row) => row !== undefined)
    await db.attachments.bulkDelete(ids)
    for (const tripId of new Set(rows.map((row) => row.tripId))) await touch(tripId)
    return rows
  })
}

/** Puts deleted attachments back. If the item one belonged to is gone by now, it becomes unassigned. */
export async function restoreAttachments(rows: Attachment[]): Promise<void> {
  await db.transaction('rw', TABLES, async () => {
    for (const row of rows) {
      if (!(await db.trips.get(row.tripId))) continue
      const kept = await targetExists(row.tripId, targetOf(row))
      await db.attachments.put(kept ? row : { ...row, ...linksFor(UNASSIGNED) })
      await touch(row.tripId)
    }
  })
}
