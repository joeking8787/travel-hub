import { showToast } from '../components/Toast'
import { isSupportedType } from '../trips/model'
import { getOpenTrip, readTrip } from '../trips/tripStore'
import { addAttachments, moveAttachment, removeAttachments } from './attachmentStore'
import { getOverlays, openAssign } from './overlays'
import { describeTarget, type Target } from './target'

export const SAVE_ERROR = 'That couldn’t be saved. Free up some space on this device, then try again.'

/** Windows often gives iPhone photos no type at all. */
const withType = (file: File) =>
  !file.type && /\.hei[cf]$/i.test(file.name) ? new File([file], file.name, { type: 'image/heic' }) : file

/** Attaches files to an item, or opens the save window if there is no item. */
export async function capture(input: File[], target: Target | null): Promise<void> {
  const files = input.map(withType).filter((file) => file.size > 0 && isSupportedType(file.type))
  if (files.length === 0) {
    showToast('Only images and PDFs can be added.')
    return
  }
  const skipped = input.length - files.length
  const note = skipped > 0 ? ` (${skipped} skipped: not an image or PDF)` : ''
  try {
    const { assign } = getOverlays()
    if (assign?.kind === 'NEW') {
      openAssign({ ...assign, files: [...assign.files, ...files] })
      return
    }
    const trip = await getOpenTrip()
    if (!trip) {
      showToast('Open a trip first, then add your screenshot.')
      return
    }
    if (!target) {
      openAssign({ kind: 'NEW', tripId: trip.id, files })
      if (note) showToast(`Ready to save${note}`)
      return
    }
    const added = await addAttachments({
      tripId: trip.id,
      files: files.map((file) => ({ fileName: file.name, blob: file })),
      target,
    })
    await announce('Attached to', trip.id, target, {
      note,
      undo: async () => void (await removeAttachments(added.map((row) => row.id))),
      change: () => openAssign({ kind: 'MOVE', tripId: trip.id, attachments: added, from: target }),
    })
  } catch (error) {
    console.error('Could not save a screenshot', error)
    showToast(SAVE_ERROR)
  }
}

export async function announce(
  verb: string,
  tripId: string,
  target: Target,
  actions: { undo: () => Promise<void>; change?: () => void; note?: string },
) {
  const trip = await readTrip(tripId)
  if (!trip) return
  const where = target.type === 'UNASSIGNED' ? 'Saved as unassigned' : `${verb} ${describeTarget(target, trip)}`
  showToast(`${where}${actions.note ?? ''}`, actions.undo, actions.change)
}

/** Moves attachments that currently share one target, and offers Undo. */
export async function move(tripId: string, ids: string[], from: Target, to: Target): Promise<void> {
  for (const id of ids) await moveAttachment(id, to)
  await announce('Moved to', tripId, to, {
    undo: async () => {
      for (const id of ids) await moveAttachment(id, from)
    },
  })
}
