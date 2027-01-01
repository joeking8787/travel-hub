import { BlobThumbnail } from '../components/BlobThumbnail'
import type { Attachment } from '../trips/model'
import { openViewer } from './overlays'

/** Thumbnails that open the viewer. */
export function AttachmentStrip({ attachments, size }: { attachments: Attachment[]; size?: string }) {
  if (attachments.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-2 py-1">
      {attachments.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            aria-label={`View ${item.caption || item.fileName}`}
            title={item.caption || item.fileName}
            onClick={() => openViewer(attachments.map((a) => a.id), item.id)}
            className="block cursor-zoom-in rounded-md hover:opacity-80"
          >
            <BlobThumbnail blob={item.thumbnailBlob ?? item.blob} size={size} />
          </button>
        </li>
      ))}
    </ul>
  )
}
