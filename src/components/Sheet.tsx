import { X } from 'lucide-react'
import { useLayoutEffect, type ReactNode } from 'react'
import { ToastArea } from './Toast'
import { useModal } from './useModal'

interface Props {
  title: string
  onClose: () => void
  /** Where pasted and dropped files go, as a `targetKey`. */
  capture?: string
  /** Slides over the right edge on a PC, instead of opening in the middle. */
  side?: boolean
  /** On a PC, opens beside this part of the page, as a small popover. */
  anchor?: DOMRect
  children: ReactNode
}

const MIDDLE = 'md:my-auto md:max-w-md md:rounded-lg'
const BESIDE = 'md:m-0 md:max-w-sm md:rounded-lg md:backdrop:bg-transparent'
const MARGIN = 8
const SIDE =
  'md:my-0 md:mr-0 md:ml-auto md:h-dvh md:max-h-none md:max-w-md md:rounded-none md:transition-transform md:duration-200 md:starting:open:translate-x-full motion-reduce:transition-none'

/** A window on a PC and a bottom sheet on a phone. */
export function Sheet({ title, onClose, capture, side = false, anchor, children }: Props) {
  const dialog = useModal()
  useLayoutEffect(() => {
    const element = dialog.current
    if (!element || !anchor || !matchMedia('(min-width: 48rem)').matches) return
    // It has no size until it is open, which `useModal` does next.
    const place = () => {
      const { width, height } = element.getBoundingClientRect()
      const left = Math.max(MARGIN, Math.min(anchor.left, innerWidth - width - MARGIN))
      const top = Math.max(MARGIN, Math.min(anchor.bottom + 4, innerHeight - height - MARGIN))
      Object.assign(element.style, { left: `${left}px`, top: `${top}px`, maxHeight: `${innerHeight - 2 * MARGIN}px` })
    }
    const observer = new ResizeObserver(place)
    observer.observe(element)
    return () => observer.disconnect()
  }, [anchor])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      data-capture={capture}
      onClose={onClose}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close() // the backdrop
      }}
      className={`mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-full overflow-y-auto rounded-t-xl border border-line bg-surface text-ink shadow-lg backdrop:bg-overlay/60 ${side ? SIDE : anchor ? BESIDE : MIDDLE}`}
    >
      <div className="p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="min-w-0 text-[18px] font-semibold wrap-anywhere">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-hover"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        {children}
      </div>
      <ToastArea />
    </dialog>
  )
}
