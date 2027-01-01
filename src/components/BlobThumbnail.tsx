import { FileText } from 'lucide-react'
import { useEffect, useState } from 'react'

/** A square preview of a stored image, or a file icon for anything else. */
export function BlobThumbnail({ blob, alt = '' }: { blob: Blob; alt?: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob.type.startsWith('image/')) return
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])

  return (
    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-hover">
      {url ? (
        <img src={url} alt={alt} className="size-full object-cover" />
      ) : (
        <FileText aria-label={alt || undefined} aria-hidden={!alt} className="size-6 text-muted" />
      )}
    </span>
  )
}
