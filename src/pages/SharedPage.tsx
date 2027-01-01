import { useLiveQuery } from 'dexie-react-hooks'
import { FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { db, type SharedFile } from '../db'
import { useHash } from '../routing'

const ERRORS: Record<string, string> = {
  save: 'Those files couldn’t be saved. Free up some space on this device, then share them again.',
  unsupported: 'Nothing was saved. Only images and PDFs can be shared here.',
}

function Thumbnail({ file }: { file: SharedFile }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!file.mimeType.startsWith('image/')) return
    const next = URL.createObjectURL(file.blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file.blob, file.mimeType])

  return (
    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-hover">
      {url ? (
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <FileText aria-hidden className="size-6 text-muted" />
      )}
    </span>
  )
}

export function SharedPage() {
  const files = useLiveQuery(() => db.sharedInbox.orderBy('id').reverse().toArray())
  const error = ERRORS[new URLSearchParams(useHash().split('?')[1]).get('error') ?? '']

  return (
    <div className="mx-auto max-w-xl py-6 md:py-14">
      <h1 className="text-[22px] font-bold">Shared files</h1>
      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-alert-line bg-alert-soft p-4 text-alert">
          {error}
        </p>
      )}
      {files?.length === 0 && (
        <p className="mt-2 text-ink-2">
          Share a screenshot or PDF from another app to Travel Planner and it appears here.
        </p>
      )}
      {files && files.length > 0 && (
        <>
          <p className="mt-2 text-ink-2">
            Received and saved on this device. Adding them to a trip arrives in a later update.
          </p>
          <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface shadow-card">
            {files.map((file) => (
              <li key={file.id} className="flex items-center gap-3 p-3">
                <Thumbnail file={file} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{file.fileName}</span>
                  <time
                    dateTime={new Date(file.receivedAt).toISOString()}
                    className="block text-[13px] text-muted tabular-nums"
                  >
                    {new Date(file.receivedAt).toLocaleString()}
                  </time>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
