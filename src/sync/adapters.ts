import { makeThumbnail } from '../attachments/thumbnail'
import { db } from '../db'
import type { ConflictChoice, SyncAdapters, SyncPayload } from '../services/googleDriveSync'
import { buildBackup, download } from '../trips/backup'
import { parseBackupJson, type BackupJson } from '../trips/backupSchema'
import type { Attachment, TripContents } from '../trips/model'
import { readAllTrips, replaceAllTrips } from '../trips/tripStore'
import { indexFileId, lastSyncedAt, markSynced, pendingSync } from './syncState'

const SCHEMA_VERSION = 1

/** Trips were edited while Drive's copy was being fetched, so nothing was replaced. Sync again. */
export class EditedMeanwhile extends Error {}

export type Version = 'push_local' | 'pull_remote'

/** A trip as in a backup file, except that `file` names a file in Drive. */
function toJson({ trip, attachments, ...rows }: TripContents): BackupJson {
  const { lastBackup: _, ...shared } = trip
  return {
    kind: 'FULL',
    exportedAt: trip.updatedAt,
    trip: shared,
    ...rows,
    attachments: attachments.map(({ blob: _blob, thumbnailBlob: _thumbnail, ...row }) => ({
      ...row, file: `att_${row.id}`, thumbnailFile: null,
    })),
  }
}

/** Checks trips from Drive as strictly as a backup file. */
function readRemote(payload: SyncPayload): BackupJson[] {
  const { trips } = payload.tripJson as { trips?: unknown }
  if (!Array.isArray(trips)) throw new TypeError('Drive’s copy has no list of trips')
  return trips.map(parseBackupJson)
}

/** The trips that differ from the other side's, or are missing there. */
function onlyIn(trips: BackupJson[], other: BackupJson[]): BackupJson[] {
  const known = new Set(other.map((trip) => JSON.stringify(trip)))
  return trips.filter((trip) => !known.has(JSON.stringify(trip)))
}

/** Downloads a backup of every trip that `choice` is about to overwrite. */
export async function saveReplaced(choice: Version, payload: SyncPayload): Promise<void> {
  const remote = readRemote(payload)
  const stored = await readAllTrips()
  const local = stored.map((contents) => parseBackupJson(toJson(contents)))
  if (choice === 'push_local') {
    for (const { kind: _, exportedAt: _at, trip, ...rows } of onlyIn(remote, local)) {
      download(await buildBackup({ ...rows, trip: { ...trip, lastBackup: null }, attachments: [] }, 'TEXT'))
    }
    return
  }
  const inDrive = new Set(remote.flatMap((trip) => trip.attachments.map(({ id }) => id)))
  const losing = new Set(onlyIn(local, remote).map(({ trip }) => trip.id))
  for (const contents of stored.filter(({ trip }) => losing.has(trip.id))) {
    // A text file holds no screenshots, so if any are only on this device, save the kind that does.
    const kind = contents.attachments.every(({ id }) => inDrive.has(id)) ? 'TEXT' : 'FULL'
    download(await buildBackup(contents, kind))
  }
}

export function createAdapters(
  onConflict: (info: ConflictChoice) => Promise<Version | 'cancel'>,
): SyncAdapters {
  /** The latest edit included in the export that the sync in progress is working from. */
  let exported: number | null = null

  return {
    // Another index file means another Google account, or data that was deleted: compare it all afresh.
    getLastSyncedAt: (fileId) => (fileId && fileId !== indexFileId() ? 0 : lastSyncedAt()),
    setLastSyncedAt: (at, fileId) => markSynced(at, exported, fileId),

    async exportLocalPayload() {
      // Read before the trips are: an edit in between is then sent twice rather than never.
      exported = pendingSync()
      const trips = await readAllTrips()
      const latest = Math.max(0, ...trips.map(({ trip }) => trip.updatedAt))
      const first = lastSyncedAt() === 0
      return {
        schemaVersion: SCHEMA_VERSION,
        // A device that has never synced and has no trips has nothing to say, so Drive's copy wins.
        updatedAt: first && trips.length === 0 ? 0 : (exported ?? (first ? latest : lastSyncedAt())),
        tripJson: { trips: trips.map(toJson) },
        attachmentRefs: trips.flatMap(({ attachments }) =>
          attachments.map(({ id, mimeType, fileName }) => ({ id, mimeType, fileName })),
        ),
      }
    },

    getAttachmentBlob: async (id) => (await db.attachments.get(id))?.blob ?? null,

    async applyRemotePayload(payload, downloaded) {
      const stored = await readAllTrips()
      const here = new Map(stored.flatMap(({ attachments }) => attachments).map((item) => [item.id, item]))
      const backups = new Map(stored.map(({ trip }) => [trip.id, trip.lastBackup]))

      // Previews are drawn before the transaction, which would end while waiting for them.
      const trips: TripContents[] = []
      for (const { kind: _, exportedAt: _at, trip, attachments, ...rows } of readRemote(payload)) {
        const images: Attachment[] = []
        for (const { file: _file, thumbnailFile: _thumbnail, ...row } of attachments) {
          const existing = here.get(row.id)
          const fetched = downloaded.get(row.id)
          // Dropping it would delete it everywhere on the next push. Another device may still be uploading.
          if (!existing && !fetched) throw new Error(`Screenshot ${row.id} is missing from Drive`)
          const blob = existing?.blob ?? new Blob([fetched!], { type: row.mimeType })
          images.push({ ...row, blob, thumbnailBlob: existing ? existing.thumbnailBlob : await makeThumbnail(blob) })
        }
        trips.push({ ...rows, trip: { ...trip, lastBackup: backups.get(trip.id) ?? null }, attachments: images })
      }
      await replaceAllTrips(trips, () => {
        if (pendingSync() !== exported) throw new EditedMeanwhile()
      })
    },

    onConflict,
  }
}
