import { Camera } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { capture } from './capture'
import type { Target } from './target'

interface Props {
  /** Where the files go. `null` asks. */
  target: Target | null
  label: string
  className?: string
  children?: ReactNode
}

/** Opens the device's picker for photos and PDFs. */
export function CaptureButton({ target, label, className, children }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => input.current?.click()}
        className={
          className ??
          'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-brand-soft hover:text-brand'
        }
      >
        {children ?? <Camera aria-hidden className="size-5" />}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept="image/*,application/pdf"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = '' // so choosing the same file again still counts as a change
          if (files.length > 0) void capture(files, target)
        }}
      />
    </>
  )
}
