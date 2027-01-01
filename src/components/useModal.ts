import { useEffect, useRef } from 'react'

/** Opens a `<dialog>` as a modal once `ready`, and gives focus back to where it was when it goes away. */
export function useModal(ready = true) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ready) return
    const before = document.activeElement
    dialog.current?.showModal()
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    }
  }, [ready])
  return dialog
}
