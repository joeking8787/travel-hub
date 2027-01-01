import { useEffect, useState, useSyncExternalStore } from 'react'

interface Toast {
  message: string
  onUndo?: () => Promise<void>
  onChange?: () => void
}

const DURATION_MS = 5000
let current: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function setToast(next: Toast | null) {
  clearTimeout(timer)
  current = next
  if (next) timer = setTimeout(() => setToast(null), DURATION_MS)
  listeners.forEach((listener) => listener())
}

/** Shows a message for 5 seconds, with an Undo or Change button for each action given. Replaces any earlier one. */
export function showToast(message: string, onUndo?: () => Promise<void>, onChange?: () => void) {
  setToast({ message, onUndo, onChange })
}

function undo(toast: Toast) {
  setToast(null)
  toast.onUndo?.().catch((error) => {
    console.error('Undo failed', error)
    showToast('That couldn’t be undone.')
  })
}

// A window covers and disables the page behind it, so only the area opened last shows the toast.
let areas: symbol[] = []
function setAreas(next: symbol[]) {
  areas = next
  listeners.forEach((listener) => listener())
}

const ACTION = 'h-11 min-w-11 shrink-0 cursor-pointer rounded-md px-3 font-semibold text-overlay-action hover:text-on-overlay'

/** `atTop` keeps clear of controls at the bottom of a full-screen view. */
export function ToastArea({ atTop = false }: { atTop?: boolean }) {
  const [area] = useState(() => Symbol())
  useEffect(() => {
    setAreas([...areas, area])
    return () => setAreas(areas.filter((other) => other !== area))
  }, [area])
  const toast = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => (areas.at(-1) === area ? current : null),
  )
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-4 z-20 flex justify-center ${
        atTop
          ? 'top-[calc(64px+env(safe-area-inset-top))]'
          : 'bottom-[calc(72px+var(--tray,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(24px+var(--tray,0px))]'
      }`}
    >
      {toast && (
        <div className="pointer-events-auto flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-on-overlay/25 bg-overlay pl-4 text-on-overlay shadow-lg">
          <span className="line-clamp-2 min-w-0 py-2 pr-2 wrap-anywhere">{toast.message}</span>
          {toast.onChange && (
            <button
              type="button"
              onClick={() => {
                setToast(null)
                toast.onChange?.()
              }}
              className={ACTION}
            >
              Change
            </button>
          )}
          {toast.onUndo && (
            <button type="button" onClick={() => undo(toast)} className={ACTION}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
