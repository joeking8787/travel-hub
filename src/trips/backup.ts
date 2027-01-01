import JSZip from 'jszip'
import { db } from '../db'
import { parseBackupJson, type AttachmentEntry, type BackupJson } from './backupSchema'
import type { Attachment, BackupKind, TripContents } from './model'
import { addTrip, readTrip, replaceTrip } from './tripStore'

const FORMAT = 'travel-hub-trip'
const VERSION = 1

/** A backup that cannot be read. The message is written for the user. */
export class BackupError extends Error {}

const NOT_A_BACKUP = 'This isn’t a Travel Planner backup. Choose a .tripbundle.zip or .trip.json file.'
const DAMAGED = 'This backup is damaged or incomplete, so nothing was imported. Try exporting it again.'
const TOO_NEW = 'This backup was made by a newer version of Travel Planner. Update the app here, then import it again.'

export interface Backup {
  kind: BackupKind
  exportedAt: number
  /** For a text-only backup, `attachments` is empty. */
  contents: TripContents
}

// --- Export ---

function backupFileName(title: string, kind: BackupKind, at: Date): string {
  const name = title.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp = [at.getFullYear(), pad(at.getMonth() + 1), pad(at.getDate()), pad(at.getHours()) + pad(at.getMinutes())]
  const short = Array.from(name).slice(0, 40).join('') || 'trip'
  return `${short}-${stamp.join('-')}${kind === 'FULL' ? '.tripbundle.zip' : '.trip.json'}`
}

const extensionOf = (type: string) => /^[a-z]+\/([a-z0-9]+)/.exec(type)?.[1] ?? 'bin'

/** Builds a backup file for a stored trip. Call `recordBackup` once it has been handed to the user. */
export async function exportTrip(id: string, kind: BackupKind): Promise<File> {
  const contents = await readTrip(id)
  if (!contents) throw new Error(`No trip ${id}`)
  const now = new Date()
  const zip = new JSZip()

  const attachments: AttachmentEntry[] = []
  if (kind === 'FULL') {
    for (const { blob, thumbnailBlob, ...row } of contents.attachments) {
      const file = `screenshots/${row.id}.${extensionOf(row.mimeType)}`
      zip.file(file, await blob.arrayBuffer())
      let thumbnailFile: string | null = null
      if (thumbnailBlob) {
        thumbnailFile = `screenshots/thumbnails/${row.id}.${extensionOf(thumbnailBlob.type)}`
        zip.file(thumbnailFile, await thumbnailBlob.arrayBuffer())
      }
      attachments.push({ ...row, file, thumbnailFile })
    }
  }

  const { lastBackup: _, ...trip } = contents.trip
  const data: BackupJson = { ...contents, kind, exportedAt: now.getTime(), trip, attachments }
  const json = JSON.stringify({ format: FORMAT, version: VERSION, ...data }, null, 2)
  const name = backupFileName(trip.title, kind, now)
  if (kind === 'TEXT') return new File([json], name, { type: 'application/json' })
  zip.file('trip.json', json, { compression: 'DEFLATE' })
  return new File([await zip.generateAsync({ type: 'arraybuffer' })], name, { type: 'application/zip' })
}

export async function recordBackup(id: string, kind: BackupKind): Promise<void> {
  await db.trips.update(id, { lastBackup: { at: Date.now(), kind } })
}

// --- Import ---

/** Detaches anything that points at an item that is not in the trip. */
function repairLinks(contents: TripContents): TripContents {
  const ids = (rows: { id: string }[]) => new Set(rows.map((row) => row.id))
  const [parts, days, stays, cards, notes] = [
    ids(contents.parts), ids(contents.days), ids(contents.stays), ids(contents.cards), ids(contents.researchNotes),
  ]
  const keep = (known: Set<string>, id: string | null) => (id !== null && known.has(id) ? id : null)

  return {
    ...contents,
    days: contents.days.map((day) => ({ ...day, partId: keep(parts, day.partId) })),
    cards: contents.cards.map((card) => {
      const dayId = card.locationState === 'SCHEDULED' ? keep(days, card.dayId) : null
      return { ...card, dayId, locationState: dayId ? 'SCHEDULED' : 'BACKLOG' }
    }),
    researchNotes: contents.researchNotes.map((note) => ({
      ...note,
      partId: keep(parts, note.partId),
      linkedDayId: keep(days, note.linkedDayId),
      promotions: note.promotions.filter(({ cardId }) => cards.has(cardId)),
    })),
    attachments: contents.attachments.map((attachment): Attachment => {
      const links = {
        dayId: keep(days, attachment.dayId),
        cardId: keep(cards, attachment.cardId),
        stayId: keep(stays, attachment.stayId),
        researchNoteId: keep(notes, attachment.researchNoteId),
      }
      const target = {
        DAY: links.dayId, CARD: links.cardId, STAY: links.stayId, RESEARCH: links.researchNoteId, UNASSIGNED: null,
      }[attachment.targetType]
      if (target) return { ...attachment, ...links }
      return { ...attachment, targetType: 'UNASSIGNED', dayId: null, cardId: null, stayId: null, researchNoteId: null, section: null }
    }),
  }
}

/** Reads and fully checks a backup without storing anything. Throws `BackupError` if it is unusable. */
export async function readBackup(file: Blob): Promise<Backup> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  let zip: JSZip | undefined
  let json: string | undefined
  if (isZip) {
    try {
      zip = await JSZip.loadAsync(bytes, { checkCRC32: true })
      json = await zip.file('trip.json')?.async('string')
    } catch {
      throw new BackupError(DAMAGED)
    }
  } else {
    json = new TextDecoder().decode(bytes)
  }
  if (json === undefined) throw new BackupError(NOT_A_BACKUP)

  let raw: { format?: unknown; version?: unknown } | null
  try {
    raw = JSON.parse(json)
  } catch {
    // A cut-off text backup is still recognisable by its first line.
    throw new BackupError(isZip || json.includes(`"format": "${FORMAT}"`) ? DAMAGED : NOT_A_BACKUP)
  }
  if (raw?.format !== FORMAT) throw new BackupError(NOT_A_BACKUP)
  if (typeof raw.version === 'number' && raw.version > VERSION) throw new BackupError(TOO_NEW)

  try {
    if (raw.version !== VERSION) throw new TypeError('Unknown version')
    const { kind, exportedAt, attachments: entries, trip, ...rows } = parseBackupJson(raw)
    if ((kind === 'FULL') !== isZip) throw new TypeError('Wrong kind of file')

    const blobAt = async (path: string, type: string) => {
      const entry = zip?.file(path)
      if (!entry) throw new TypeError(`Missing ${path}`)
      return new Blob([await entry.async('arraybuffer')], { type })
    }
    const attachments: Attachment[] = []
    for (const { file: path, thumbnailFile, ...row } of entries) {
      const extension = thumbnailFile?.split('.').pop()
      attachments.push({
        ...row,
        blob: await blobAt(path, row.mimeType),
        thumbnailBlob: thumbnailFile === null ? null : await blobAt(thumbnailFile, `image/${extension}`),
      })
    }

    for (const table of [...Object.values(rows), attachments]) {
      if (table.some((row) => row.tripId !== trip.id)) throw new TypeError('Row from another trip')
      if (new Set(table.map((row) => row.id)).size !== table.length) throw new TypeError('Repeated id')
    }
    const contents = repairLinks({ trip: { ...trip, lastBackup: { at: exportedAt, kind } }, ...rows, attachments })
    return { kind, exportedAt, contents }
  } catch (error) {
    console.error('Backup refused', error)
    throw new BackupError(DAMAGED)
  }
}

/** The same trip with fresh ids throughout, so it shares nothing with the original. */
function copyOf(contents: TripContents): TripContents {
  const fresh = new Map<string, string>()
  const renew = (id: string) => {
    if (!fresh.has(id)) fresh.set(id, crypto.randomUUID())
    return fresh.get(id)!
  }
  const link = (id: string | null) => (id === null ? null : renew(id))
  const own = <T extends { id: string; tripId: string }>(row: T): T => ({
    ...row,
    id: renew(row.id),
    tripId: renew(row.tripId),
  })
  return {
    trip: { ...contents.trip, id: renew(contents.trip.id), title: `${contents.trip.title} (copy)` },
    parts: contents.parts.map(own),
    days: contents.days.map((row) => ({ ...own(row), partId: link(row.partId) })),
    stays: contents.stays.map(own),
    cards: contents.cards.map((row) => ({ ...own(row), dayId: link(row.dayId) })),
    researchNotes: contents.researchNotes.map((row) => ({
      ...own(row), partId: link(row.partId), linkedDayId: link(row.linkedDayId),
      promotions: row.promotions.map(({ line, cardId }) => ({ line, cardId: renew(cardId) })),
    })),
    attachments: contents.attachments.map((row) => ({
      ...own(row), dayId: link(row.dayId), cardId: link(row.cardId), stayId: link(row.stayId),
      researchNoteId: link(row.researchNoteId),
    })),
  }
}

/**
 * Stores a backup and returns the trip's id. `NEW` keeps the trip's identity if it is not on this device,
 * and makes a separate copy if it is. `REPLACE` overwrites the trip with the same identity.
 */
export async function importBackup({ kind, contents }: Backup, mode: 'NEW' | 'REPLACE'): Promise<string> {
  return db.transaction('rw', db.tables, async () => {
    const existing = await readTrip(contents.trip.id)
    if (mode === 'NEW') {
      const added = existing ? copyOf(contents) : contents
      await addTrip(added)
      return added.trip.id
    }
    // A text-only file says nothing about screenshots, so the ones already here stay.
    await replaceTrip(
      kind === 'TEXT' && existing ? repairLinks({ ...contents, attachments: existing.attachments }) : contents,
    )
    return contents.trip.id
  })
}
