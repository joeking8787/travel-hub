import { db } from '../db'

/** Must match `share_target.params.files[0].name` in the web manifest. */
export const SHARE_FIELD = 'screenshots'

const isSupported = (file: File) => file.type.startsWith('image/') || file.type === 'application/pdf'

/** Stores the supported files from a share-sheet POST and returns how many were kept. */
export async function receiveShare(form: FormData): Promise<number> {
  const files = form
    .getAll(SHARE_FIELD)
    .filter((entry): entry is File => entry instanceof File && entry.size > 0 && isSupported(entry))
  const receivedAt = Date.now()
  await db.sharedInbox.bulkAdd(
    files.map((file) => ({ fileName: file.name, mimeType: file.type, blob: file, receivedAt })),
  )
  return files.length
}
