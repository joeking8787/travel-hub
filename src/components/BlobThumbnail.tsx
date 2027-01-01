import { FileText } from 'lucide-react'
import { useEffect, useState } from 'react'

interface Props {
  blob: Blob
  alt?: string
  large?: boolean
  /** The size of the square. */
  size?: string
}

/** A square preview of a stored image (or the whole image if `large`), or a file icon for anything else. */
export function BlobThumbnail({ blob, alt = '', large = false, size = 'size-14' }: Props) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob.type.startsWith('image/')) return
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])

  if (url && large) {
    return <img src={url} alt={alt} onError={() => setUrl(undefined)} className="max-h-52 max-w-full rounded-md" />
  }
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-hover`}>
      {url ? (
        <img src={url} alt={alt} onError={() => setUrl(undefined)} className="size-full object-cover" />
      ) : (
        <FileText aria-label={alt || undefined} aria-hidden={!alt} className="size-6 text-muted" />
      )}
    </span>
  )
}
