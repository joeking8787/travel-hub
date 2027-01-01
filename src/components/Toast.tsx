import { useSyncExternalStore } from 'react'

interface Toast {
  message: string
  onUndo?: () => Promise<void>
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

/** Shows a message for 5 seconds, with an Undo button if `onUndo` is given. Replaces any earlier one. */
export function showToast(message: string, onUndo?: () => Promise<void>) {
  setToast({ message, onUndo })
}

function undo(toast: Toast) {
  setToast(null)
  toast.onUndo?.().catch((error) => {
    console.error('Undo failed', error)
    showToast('That couldn’t be undone.')
  })
}

export function ToastArea() {
  const toast = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom))] z-20 flex justify-center md:bottom-6"
    >
      {toast && (
        <div className="pointer-events-auto flex min-h-11 max-w-full items-center gap-2 rounded-lg bg-ink pl-4 text-surface shadow-lg">
          <span className="min-w-0 truncate py-2 pr-2">{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => undo(toast)}
              className="h-11 min-w-11 cursor-pointer rounded-md px-4 font-semibold text-brand-line hover:text-surface"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
