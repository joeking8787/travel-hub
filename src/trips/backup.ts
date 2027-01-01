import JSZip from 'jszip'
import { db } from '../db'
import { notAnEdit } from '../sync/edits'
import { FieldError, describeFieldError, labelOf, parseBackupJson, type AttachmentEntry, type BackupJson } from './backupSchema'
import { looksLikeTrip, parseLooseTrip } from './looseImport'
import type { Attachment, BackupKind, TripContents } from './model'
import { addTrip, readTrip, replaceTrip } from './tripStore'

const FORMAT = 'travel-hub-trip'
const VERSION = 1

/** A backup that cannot be read. The message is written for the user. */
export class BackupError extends Error {}

const NOT_A_BACKUP =
  'This isn’t a Travel Planner trip file. Choose a .tripbundle.zip backup, or a trip saved as JSON (.json or .txt).'
const DAMAGED = 'This backup is damaged or incomplete, so nothing was imported. Try exporting it again.'
const NOT_JSON = 'This looks like a trip, but its text isn’t valid JSON, so nothing was imported. It may be cut off.'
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
  return buildBackup(contents, kind)
}

export async function buildBackup(contents: TripContents, kind: BackupKind): Promise<File> {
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
  await db.transaction('rw', db.trips, async () => {
    notAnEdit() // it stays on this device
    await db.trips.update(id, { lastBackup: { at: Date.now(), kind } })
  })
}

/** Hands a file to the user as a download. */
export function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  // The browser reads the file after this returns, so give it plenty of time.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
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

  let raw: unknown
  try {
    raw = JSON.parse(json.replace(/^\uFEFF/, ''))
  } catch (error) {
    // A cut-off text backup is still recognisable by its first line.
    if (isZip || json.includes(`"format": "${FORMAT}"`)) throw new BackupError(DAMAGED)
    if (json.includes('"trip"')) throw new BackupError(`${NOT_JSON} (${(error as Error).message})`)
    throw new BackupError(NOT_A_BACKUP)
  }
  const record = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  // Hand-written files sometimes say `schemaVersion` instead.
  const version = record.version ?? record.schemaVersion
  if (typeof version === 'number' && version > VERSION) throw new BackupError(TOO_NEW)

  try {
    let backup: BackupJson
    if (isZip) {
      // A full backup only ever comes from the app, so it is held to the exact format.
      if (record.format !== FORMAT) throw new BackupError(NOT_A_BACKUP)
      if (record.version !== VERSION) throw new TypeError('Unknown version')
      backup = parseBackupJson(raw)
      if (backup.kind !== 'FULL') throw new TypeError('Wrong kind of file')
    } else {
      // Text: a backup from the app, or a trip written by hand or by an AI tool.
      if (!looksLikeTrip(raw)) throw new BackupError(NOT_A_BACKUP)
      backup = parseLooseTrip(raw)
    }
    const { kind, exportedAt, attachments: entries, trip, ...rows } = backup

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

    const tables: [string, { id: string; tripId: string }[]][] = Object.entries({ ...rows, attachments })
    for (const [key, table] of tables) {
      table.forEach((row, index) => {
        if (row.tripId !== trip.id) throw new FieldError('belongs to another trip', [key, index, 'tripId'], { 1: labelOf(row) ?? '' })
        const first = table.findIndex((other) => other.id === row.id)
        if (first !== index) {
          throw new FieldError(`has the same id as item ${first + 1} of the list`, [key, index, 'id'], { 1: labelOf(row) ?? '' })
        }
      })
    }
    const contents = repairLinks({ trip: { ...trip, lastBackup: { at: exportedAt, kind } }, ...rows, attachments })
    return { kind, exportedAt, contents }
  } catch (error) {
    if (error instanceof BackupError) throw error
    console.error('Backup refused', error)
    if (error instanceof FieldError) {
      const detail = `${describeFieldError(error)}.`
      throw new BackupError(isZip ? `${DAMAGED} ${detail}` : `Nothing was imported. ${detail}`)
    }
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
