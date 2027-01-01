import { Minus, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FIT, maxScale, pan, zoomAt, type Bounds, type View } from './zoom'

const STEP = 1.5
const ROUND_BUTTON =
  'flex size-11 cursor-pointer items-center justify-center rounded-full bg-overlay/80 text-on-overlay hover:bg-overlay disabled:cursor-default disabled:opacity-40'

/** One image that can be zoomed (wheel, pinch, double-tap, keys or buttons) and dragged. */
export function ZoomStage({ url, alt, onError }: { url: string; alt: string; onError: () => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const [view, setView] = useState<View>(FIT)

  function bounds(): Bounds {
    const box = stage.current!
    const img = image.current!
    return {
      stage: { width: box.clientWidth, height: box.clientHeight },
      image: { width: img.offsetWidth, height: img.offsetHeight },
      naturalWidth: img.naturalWidth,
    }
  }
  /** Measured from the stage's centre. */
  function pointAt(event: { clientX: number; clientY: number }) {
    const box = stage.current!.getBoundingClientRect()
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 }
  }
  const zoomBy = (factor: number, point = { x: 0, y: 0 }) => setView((v) => zoomAt(v, factor, point, bounds()))

  useEffect(() => {
    const element = stage.current!
    // React's own wheel handler cannot stop the page from scrolling or zooming.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const pixels = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1)
      // Trackpad pinches arrive as ctrl+wheel with much smaller steps.
      zoomBy(Math.exp(-pixels * (event.ctrlKey ? 0.01 : 0.002)), pointAt(event))
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey) return
      if (event.key === '+' || event.key === '=') zoomBy(STEP)
      if (event.key === '-') zoomBy(1 / STEP)
      if (event.key === '0') setView(FIT)
    }
    const resize = new ResizeObserver(() => setView((v) => pan(v, 0, 0, bounds())))
    element.addEventListener('wheel', onWheel, { passive: false })
    document.addEventListener('keydown', onKey)
    resize.observe(element)
    return () => {
      element.removeEventListener('wheel', onWheel)
      document.removeEventListener('keydown', onKey)
      resize.disconnect()
    }
  }, [])

  function onPointerMove(event: React.PointerEvent) {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    const after = pointAt(event)
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
    pointers.current.set(event.pointerId, after)
    const limits = bounds()
    if (!other) {
      setView((v) => pan(v, after.x - before.x, after.y - before.y, limits))
      return
    }
    const distance = (p: { x: number; y: number }) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y))
    const middle = { x: (after.x + other.x) / 2, y: (after.y + other.y) / 2 }
    setView((v) =>
      pan(
        zoomAt(v, distance(after) / distance(before), middle, limits),
        (after.x - before.x) / 2,
        (after.y - before.y) / 2,
        limits,
      ),
    )
  }
  const release = (event: React.PointerEvent) => void pointers.current.delete(event.pointerId)

  return (
    <>
      <div
        ref={stage}
        data-testid="zoom-stage"
        className={`absolute inset-0 flex touch-none items-center justify-center overflow-hidden select-none ${view.scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          pointers.current.set(event.pointerId, pointAt(event))
        }}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onDoubleClick={(event) => (view.scale > 1 ? setView(FIT) : zoomBy(Math.min(3, maxScale(bounds())), pointAt(event)))}
      >
        <img
          ref={image}
          src={url}
          alt={alt}
          draggable={false}
          onError={onError}
          className="max-h-full max-w-full bg-surface"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        />
      </div>
      <div className="absolute right-3 bottom-3 flex gap-2">
        <button type="button" aria-label="Zoom out" disabled={view.scale <= 1} onClick={() => zoomBy(1 / STEP)} className={ROUND_BUTTON}>
          <Minus aria-hidden className="size-5" />
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(STEP)} className={ROUND_BUTTON}>
          <Plus aria-hidden className="size-5" />
        </button>
      </div>
    </>
  )
}
