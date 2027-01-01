import { useEffect } from 'react'
import { ToastArea } from '../components/Toast'
import { AssignDialog } from './AssignDialog'
import { capture } from './capture'
import { Lightbox } from './Lightbox'
import { useOverlays } from './overlays'
import { parseTargetKey, type Target } from './target'

const CAPTURE = '[data-capture]'

const readTarget = (element: Element | null | undefined): Target | null => {
  const key = element?.closest<HTMLElement>(CAPTURE)?.dataset.capture
  return key ? parseTargetKey(key) : null
}

const isTextField = (element: Element | null) =>
  element instanceof HTMLElement &&
  (element.isContentEditable || element.matches('textarea, input:not([type=checkbox], [type=radio], [type=button], [type=file])'))

/** The item being typed in, else the one under the mouse, else the one with keyboard focus. */
function pasteTarget(): Target | null {
  // An open window takes the paste, if it is about one item. Otherwise it asks.
  const dialog = [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1)
  if (dialog) return dialog.dataset.capture ? readTarget(dialog) : null
  const focused = document.activeElement
  const hovered = [...document.querySelectorAll(`${CAPTURE}:hover`)].at(-1)
  return (isTextField(focused) ? readTarget(focused) : null) ?? readTarget(hovered) ?? readTarget(focused)
}

/** Every pasted image is called `image.png`, so give it a name that says when it was taken. */
function nameForPaste(file: File): File {
  if (!/^image\.\w+$/.test(file.name)) return file
  const now = new Date()
  const two = (value: number) => String(value).padStart(2, '0')
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
  const time = `${two(now.getHours())}.${two(now.getMinutes())}.${two(now.getSeconds())}`
  return new File([file], `Screenshot ${date} ${time}.${file.name.split('.').pop()}`, { type: file.type })
}

function onPaste(event: ClipboardEvent) {
  const files = [...(event.clipboardData?.files ?? [])]
  if (files.length === 0) return
  // Word and Excel put a picture next to the text. When typing, the text is what was meant.
  if (isTextField(document.activeElement) && event.clipboardData?.getData('text/plain')) return
  event.preventDefault()
  void capture(files.map(nameForPaste), pasteTarget())
}

let highlighted: Element | null = null
function highlight(next: Element | null) {
  if (next === highlighted) return
  highlighted?.removeAttribute('data-drop-over')
  next?.setAttribute('data-drop-over', '')
  highlighted = next
}

const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false

function onDragOver(event: DragEvent) {
  if (!hasFiles(event)) return
  event.preventDefault()
  highlight((event.target as Element).closest?.(CAPTURE) ?? null)
}

function onDragLeave(event: DragEvent) {
  if (!event.relatedTarget) highlight(null) // left the window
}

function onDrop(event: DragEvent) {
  if (!hasFiles(event)) return
  // Without this the browser would leave the app to show the file.
  event.preventDefault()
  highlight(null)
  void capture([...event.dataTransfer!.files], readTarget(event.target as Element))
}

/** Listens for paste and drop across the app, and shows the save window, viewer and toasts. */
export function CaptureLayer() {
  const { assign, viewer } = useOverlays()
  useEffect(() => {
    document.addEventListener('paste', onPaste)
    document.addEventListener('dragover', onDragOver)
    document.addEventListener('dragleave', onDragLeave)
    document.addEventListener('drop', onDrop)
    return () => {
      document.removeEventListener('paste', onPaste)
      document.removeEventListener('dragover', onDragOver)
      document.removeEventListener('dragleave', onDragLeave)
      document.removeEventListener('drop', onDrop)
    }
  }, [])

  return (
    <>
      {/* The viewer covers the page, so it shows the toasts itself while it is open. */}
      {viewer ? <Lightbox {...viewer} /> : <ToastArea />}
      {assign && <AssignDialog request={assign} />}
    </>
  )
}
