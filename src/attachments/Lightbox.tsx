import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, FileText, FolderInput, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { showToast, ToastArea } from '../components/Toast'
import { useModal } from '../components/useModal'
import { db } from '../db'
import type { Attachment } from '../trips/model'
import { removeAttachments, restoreAttachments, setCaption } from './attachmentStore'
import { closeViewer, getOverlays, openAssign } from './overlays'
import { targetOf } from './target'
import { ZoomStage } from './ZoomStage'

const BUTTON =
  'flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md px-3 font-semibold text-on-overlay hover:bg-on-overlay/15'
const ARROW =
  'absolute top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-overlay/80 text-on-overlay hover:bg-overlay'

function Viewed({ attachment }: { attachment: Attachment }) {
  const [url, setUrl] = useState<string>()
  const [broken, setBroken] = useState(false)
  const { id, blob, mimeType, fileName, caption } = attachment
  // An attachment's file never changes, so later edits to its caption must not reload the image.
  useEffect(() => {
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [id])
  if (!url) return null

  if (mimeType.startsWith('image/') && !broken) {
    return <ZoomStage url={url} alt={caption || fileName} onError={() => setBroken(true)} />
  }
  const isPdf = mimeType === 'application/pdf'
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-16 text-center text-on-overlay">
      <FileText aria-hidden className="size-16 opacity-70" />
      <p className="max-w-full font-medium wrap-anywhere">{fileName}</p>
      {!isPdf && <p className="text-[13px] opacity-80">This browser can’t show this image, but the file is safe.</p>}
      <a
        href={url}
        {...(isPdf ? { target: '_blank', rel: 'noopener' } : { download: fileName })}
        className="inline-flex min-h-11 items-center rounded-md bg-surface px-4 font-semibold text-ink hover:bg-hover"
      >
        {isPdf ? 'Open PDF' : 'Save a copy'}
      </a>
    </div>
  )
}

function CaptionField({ attachment }: { attachment: Attachment }) {
  const [text, setText] = useState(attachment.caption)
  return (
    <input
      aria-label="Caption"
      placeholder="Add a caption"
      value={text}
      enterKeyHint="done"
      autoComplete="off"
      onChange={(event) => {
        setText(event.target.value)
        setCaption(attachment.id, event.target.value).catch((error) => {
          console.error('Could not save the caption', error)
          showToast('The caption couldn’t be saved.')
        })
      }}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      className="h-11 w-full min-w-0 rounded-md border border-on-overlay/30 bg-transparent px-3 text-on-overlay placeholder:text-on-overlay/60 sm:flex-1"
    />
  )
}

/** Full-screen viewer for a set of attachments. */
export function Lightbox({ ids, startId }: { ids: string[]; startId: string }) {
  const [currentId, setCurrentId] = useState(startId)
  const rows = useLiveQuery(async () => (await db.attachments.bulkGet(ids)).filter((row) => row !== undefined), [ids])
  const index = rows?.findIndex((row) => row.id === currentId) ?? -1
  const current = rows?.[index]
  const dialog = useModal(rows !== undefined)

  const step = (by: number) => {
    if (rows && rows.length > 1 && index >= 0) setCurrentId(rows[(index + by + rows.length) % rows.length].id)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || getOverlays().assign) return
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  async function remove() {
    if (!rows || !current) return
    try {
      const next = rows[index + 1] ?? rows[index - 1]
      const removed = await removeAttachments([current.id])
      showToast(`Deleted “${current.caption || current.fileName}”`, () => restoreAttachments(removed))
      if (next) setCurrentId(next.id)
      else closeViewer()
    } catch (error) {
      console.error('Could not delete a screenshot', error)
      showToast('That couldn’t be deleted. Reload the app and try again.')
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Screenshot viewer"
      onClose={closeViewer}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-on-overlay backdrop:bg-[rgba(9,13,22,0.92)] backdrop:backdrop-blur-sm"
    >
      {current && (
        <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center gap-2 p-2">
            <p className="min-w-0 flex-1 truncate px-2 text-[13px]">{current.fileName}</p>
            {rows!.length > 1 && (
              <p className="shrink-0 text-[13px] tabular-nums">
                {index + 1} / {rows!.length}
              </p>
            )}
            <button type="button" aria-label="Close" onClick={closeViewer} className={BUTTON}>
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div className="relative min-h-0 flex-1">
            <Viewed key={current.id} attachment={current} />
            {rows!.length > 1 && (
              <>
                <button type="button" aria-label="Previous" onClick={() => step(-1)} className={`${ARROW} left-2`}>
                  <ChevronLeft aria-hidden className="size-6" />
                </button>
                <button type="button" aria-label="Next" onClick={() => step(1)} className={`${ARROW} right-2`}>
                  <ChevronRight aria-hidden className="size-6" />
                </button>
              </>
            )}
          </div>
          <div className="flex flex-col gap-2 p-3 sm:flex-row">
            <CaptionField key={current.id} attachment={current} />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  openAssign({ kind: 'MOVE', tripId: current.tripId, attachments: [current], from: targetOf(current) })
                }
                className={BUTTON}
              >
                <FolderInput aria-hidden className="size-5" />
                Move
              </button>
              <button type="button" onClick={() => void remove()} className={BUTTON}>
                <Trash2 aria-hidden className="size-5" />
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      <ToastArea atTop />
    </dialog>
  )
}
